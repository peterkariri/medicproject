import { beforeEach, describe, expect, it } from 'vitest';
import {
  ALL_PROGRAMMES,
  __resetStore,
  createCampaign,
  createPerson,
  createTicket,
  closeCampaign,
  endCall,
  getCampaigns,
  getMentorship,
  getMessages,
  getThreadsFor,
  getTickets,
  markThreadRead,
  search,
  sendMessage,
  startCall,
} from '@/lib/db';
import { computeHealth } from '@/lib/health';
import { DEMO_PROGRAMME_ID } from '@/lib/seed';

const PAIR = 'ms-jenkins-chen';
const MENTEE = 'p-sarah-jenkins';
const MENTOR = 'p-sarah-chen';

beforeEach(() => {
  __resetStore();
});

describe('messaging', () => {
  it('counts a sent message towards engagement and recency', async () => {
    const before = getMentorship(PAIR)!;
    const messages = before.messagesLast30d;
    getMentorship(PAIR)!.lastActivityAt = new Date(Date.now() - 12 * 86_400_000).toISOString();

    const message = await sendMessage({ mentorshipId: PAIR, authorId: MENTOR, body: 'See you Thursday' });

    expect(message).not.toBeNull();
    const after = getMentorship(PAIR)!;
    expect(after.messagesLast30d).toBe(messages + 1);
    expect(computeHealth(after).daysInactive).toBe(0);
  });

  it('marks the author as having read their own message', async () => {
    const message = (await sendMessage({ mentorshipId: PAIR, authorId: MENTEE, body: 'Noted' }))!;
    expect(message.readBy).toEqual([MENTEE]);
  });

  it('rejects an unknown mentorship', async () => {
    expect(await sendMessage({ mentorshipId: 'nope', authorId: MENTEE, body: 'hi' })).toBeNull();
  });

  it('lists threads newest first with an unread count', async () => {
    await sendMessage({ mentorshipId: PAIR, authorId: MENTOR, body: 'Unread by the mentee' });

    const threads = getThreadsFor(MENTEE);
    const thread = threads.find((t) => t.mentorship.id === PAIR)!;

    expect(thread.counterpart?.id).toBe(MENTOR);
    expect(thread.unread).toBeGreaterThan(0);
    expect(thread.lastMessage?.body).toBe('Unread by the mentee');
  });

  it('clears unread state when the thread is opened', async () => {
    await sendMessage({ mentorshipId: PAIR, authorId: MENTOR, body: 'Please review' });
    await markThreadRead(PAIR, MENTEE);

    expect(getMessages(PAIR).every((m) => m.readBy.includes(MENTEE))).toBe(true);
    expect(getThreadsFor(MENTEE).find((t) => t.mentorship.id === PAIR)!.unread).toBe(0);
  });
});

describe('video sessions', () => {
  it('books a completed session and lifts the health score', async () => {
    const before = getMentorship(PAIR)!;
    const sessions = before.sessionsCompleted;
    const healthBefore = computeHealth(before).score;

    const call = (await startCall(PAIR, MENTOR))!;
    const result = (await endCall(call.id))!;

    expect(result.call.endedAt).not.toBeNull();
    expect(result.call.durationMin).toBeGreaterThanOrEqual(1);
    expect(result.mentorship.sessionsCompleted).toBe(sessions + 1);
    expect(computeHealth(result.mentorship).score).toBeGreaterThanOrEqual(healthBefore);
  });

  it('completes the scheduled meeting it was opened from', async () => {
    const call = (await startCall(PAIR, MENTOR))!;
    expect(call.meetingId).not.toBeNull();

    await endCall(call.id);
    // The meeting the call was attached to is no longer upcoming.
    const next = (await startCall(PAIR, MENTOR))!;
    expect(next.meetingId).not.toBe(call.meetingId);
  });

  it('cannot be ended twice, and rejects unknown pairings', async () => {
    const call = (await startCall(PAIR, MENTOR))!;
    expect(await endCall(call.id)).not.toBeNull();
    expect(await endCall(call.id)).toBeNull();
    expect(await startCall('nope', MENTOR)).toBeNull();
  });
});

describe('campaigns and tickets', () => {
  it('opens a campaign at the top of the list and closes it', async () => {
    const campaign = await createCampaign({
      title: 'Neurology recruitment',
      specialty: 'Neurology',
      target: 12,
      note: 'Close the gap',
      createdBy: 'p-priya-raman',
    });

    expect(getCampaigns()[0]!.id).toBe(campaign.id);
    expect(campaign.status).toBe('running');
    expect((await closeCampaign(campaign.id))!.status).toBe('closed');
    expect(await closeCampaign('missing')).toBeNull();
  });

  it('files a support ticket against the caller', async () => {
    const ticket = await createTicket({
      personId: MENTEE,
      category: 'Matching',
      subject: 'Specialty mismatch',
      body: 'My match is outside my target specialty.',
    });

    expect(ticket.status).toBe('open');
    expect(getTickets(MENTEE)).toContainEqual(ticket);
    expect(getTickets('someone-else')).toHaveLength(0);
  });
});

describe('search', () => {
  it('ignores queries shorter than two characters', async () => {
    expect(search('a', ALL_PROGRAMMES)).toEqual([]);
    expect(search(' ', ALL_PROGRAMMES)).toEqual([]);
  });

  it('finds people by name, specialty and interest', async () => {
    const byName = search('jenkins', ALL_PROGRAMMES);
    expect(byName.some((h) => h.kind === 'person' && h.title === 'Dr. Sarah Jenkins')).toBe(true);

    const bySpecialty = search('cardiology', ALL_PROGRAMMES);
    expect(bySpecialty.some((h) => h.kind === 'person')).toBe(true);
  });

  it('spans pairings, research and the archive', async () => {
    const kinds = new Set(search('cardio', ALL_PROGRAMMES).map((h) => h.kind));
    expect(kinds.size).toBeGreaterThan(1);

    const archive = search('telehealth', ALL_PROGRAMMES);
    expect(archive.some((h) => h.kind === 'archive' || h.kind === 'publication')).toBe(true);
  });

  it('links every hit somewhere real', async () => {
    expect(search('neuro', ALL_PROGRAMMES).every((hit) => hit.href.startsWith('/'))).toBe(true);
  });

  it("keeps one programme's people and pairings out of another programme's results", () => {
    // Dr. Sarah Jenkins is seeded into DEMO_PROGRAMME_ID. A caller scoped to a
    // different tenant must not be able to find her by searching — the API
    // route used to pass no scope at all, so any signed-in user in any
    // programme could search up another programme's roster by name.
    const withinTenant = search('jenkins', DEMO_PROGRAMME_ID);
    expect(withinTenant.some((h) => h.kind === 'person' && h.title === 'Dr. Sarah Jenkins')).toBe(
      true,
    );

    const otherTenant = search('jenkins', 'prog-does-not-exist');
    expect(otherTenant.some((h) => h.kind === 'person')).toBe(false);

    // Admins (ALL_PROGRAMMES) are the one caller entitled to search across
    // every tenant.
    expect(search('jenkins', ALL_PROGRAMMES).some((h) => h.kind === 'person')).toBe(true);
  });
});

describe('registration profiles', () => {
  it('creates a domain profile for a new account', async () => {
    const person = await createPerson({
      name: 'Dr. Amara Okonkwo',
      role: 'mentor',
      programmeId: DEMO_PROGRAMME_ID,
      email: 'amara@example.org',
      specialty: 'Neurology',
    });

    expect(person.id).toMatch(/^p-/);
    expect(person.capacity).toBe(4);
    expect(search('Amara', ALL_PROGRAMMES).some((h) => h.title === 'Dr. Amara Okonkwo')).toBe(true);
  });

  it('defaults a mentee profile without mentor-only fields', async () => {
    const person = await createPerson({
      name: 'Dr. New Mentee',
      role: 'mentee',
      programmeId: DEMO_PROGRAMME_ID,
      email: 'n@example.org',
    });

    // Neutral defaults, not a hospital residency's: an SYP is not a "PGY-1
    // clinician", and an unknown institution is none, not the first one.
    expect(person.stage).toBe('—');
    expect(person.title).toBe('Student or young professional');
    expect(person.institutionId).toBe('');
    expect(person.capacity).toBeUndefined();
  });
});
