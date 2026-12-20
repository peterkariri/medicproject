import { beforeEach, describe, expect, it } from 'vitest';
import {
  __resetStore,
  addActionItem,
  advanceMilestone,
  anonymizePerson,
  approveMatch,
  createPerson,
  createResearchProject,
  decideGoal,
  dismissInsight,
  ensureWorkspace,
  getAtRiskMentorships,
  getGoalsForMentee,
  getInsights,
  getMentorship,
  getMentorshipsForMentor,
  getMilestones,
  getNotifications,
  getPeopleAssignedTo,
  getPendingGoalsForMentor,
  getPerson,
  getUnreadCount,
  getWorkspace,
  markAllNotificationsRead,
  programmeSnapshot,
  recordIntervention,
  scheduleMeeting,
  toggleActionItem,
  updateConnection,
  updateNotes,
} from '@/lib/db';
import { computeHealth } from '@/lib/health';
import { DEMO_PROGRAMME_ID } from '@/lib/seed';

beforeEach(() => {
  __resetStore();
});

describe('interventions', () => {
  it('lifts health by resetting inactivity and clearing the communication flag', async () => {
    const [worst] = getAtRiskMentorships(DEMO_PROGRAMME_ID);
    expect(worst).toBeDefined();

    const before = worst!.health.score;
    const result = await recordIntervention(worst!.mentorship.id, 'Re-engagement session');

    expect(result).not.toBeNull();
    expect(result!.health.score).toBeGreaterThan(before);
    expect(getMentorship(worst!.mentorship.id)!.flags).not.toContain('flagged-communication');
  });

  it('returns null for an unknown pairing', async () => {
    expect(await recordIntervention('does-not-exist', 'note')).toBeNull();
  });
});

describe('goals', () => {
  it('approving a goal credits the pairing and records activity', async () => {
    const mentorship = getMentorshipsForMentor('p-sarah-chen')[0]!;
    const goal = getPendingGoalsForMentor('p-sarah-chen').find(
      (g) => g.mentorshipId === mentorship.id,
    );
    expect(goal).toBeDefined();

    const before = mentorship.goalsCompleted;
    await decideGoal(goal!.id, 'approved');

    expect(getMentorship(mentorship.id)!.goalsCompleted).toBe(
      Math.min(before + 1, mentorship.goalsTotal),
    );
    expect(getGoalsForMentee(goal!.menteeId).find((g) => g.id === goal!.id)!.status).toBe(
      'approved',
    );
  });

  it('rejecting a goal leaves the completion count alone', async () => {
    const goal = getPendingGoalsForMentor('p-sarah-chen')[0]!;
    const before = getMentorship(goal.mentorshipId)!.goalsCompleted;

    await decideGoal(goal.id, 'rejected');

    expect(getMentorship(goal.mentorshipId)!.goalsCompleted).toBe(before);
  });
});

describe('milestones', () => {
  it('completing one promotes the next upcoming milestone', async () => {
    const before = getMilestones('p-sarah-jenkins');
    const current = before.find((m) => m.status === 'current')!;
    const nextUp = before.find((m) => m.status === 'upcoming')!;

    await advanceMilestone(current.id, 100);

    const after = getMilestones('p-sarah-jenkins');
    expect(after.find((m) => m.id === current.id)!.status).toBe('completed');
    expect(after.find((m) => m.id === nextUp.id)!.status).toBe('current');
  });

  it('clamps progress into 0–100', async () => {
    const current = getMilestones('p-sarah-jenkins').find((m) => m.status === 'current')!;
    expect((await advanceMilestone(current.id, 250))!.progress).toBe(100);

    __resetStore();
    const again = getMilestones('p-sarah-jenkins').find((m) => m.status === 'current')!;
    expect((await advanceMilestone(again.id, -40))!.progress).toBe(0);
  });
});

describe('matching approvals', () => {
  // Real WMW people, verified against the actual seeded store rather than
  // assumed: p-anakaren.fyepez-at-gmail.com has no mentorship yet,
  // p-ciaraacha-at-gmail.com carries 0 of 4 mentees, p-esraa.dakhly-at-gmail.com
  // carries 4 of 4 (exactly full), and p-ana.andrun-at-gmail.com is already
  // paired via ms-p-bmvarga-at-gmail.com-p-ana.andrun-at-gmail.com.
  const UNPAIRED_MENTEE = 'p-anakaren.fyepez-at-gmail.com';
  const OPEN_MENTOR = 'p-ciaraacha-at-gmail.com';
  const FULL_MENTOR = 'p-esraa.dakhly-at-gmail.com';
  const PAIRED_MENTEE = 'p-ana.andrun-at-gmail.com';
  const PAIRED_MENTEE_CURRENT_MENTORSHIP = 'ms-p-bmvarga-at-gmail.com-p-ana.andrun-at-gmail.com';

  it('opens an active mentorship for an unpaired mentee', async () => {
    const before = programmeSnapshot(DEMO_PROGRAMME_ID).activePairs;
    const result = await approveMatch(UNPAIRED_MENTEE, OPEN_MENTOR, 91, {
      decidedBy: 'p-coordinator',
    });

    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected approval to succeed');
    expect(result.mentorship.status).toBe('active');
    expect(getMentorshipsForMentor(OPEN_MENTOR)).toContainEqual(result.mentorship);
    // This pair is in prog-wmw, not the demo programme, so the demo snapshot
    // is unaffected — asserted to make that scoping explicit, not by accident.
    expect(programmeSnapshot(DEMO_PROGRAMME_ID).activePairs).toBe(before);
  });

  it('opens a workspace for the new pairing, so the pair can book sessions', async () => {
    const result = await approveMatch(UNPAIRED_MENTEE, OPEN_MENTOR, 91, {
      decidedBy: 'p-coordinator',
    });
    if (!result.ok) throw new Error('expected approval to succeed');
    const ws = getWorkspace(result.mentorship.id);
    expect(ws).toBeDefined();
    expect(ws!.notes).toBe('');
    expect(ws!.synthesis.paragraphs).toEqual([]);
    // Calling again keeps the same workspace rather than replacing it.
    await updateNotes(result.mentorship.id, 'first session plan');
    expect((await ensureWorkspace(result.mentorship.id))!.notes).toBe('first session plan');
  });

  it('opens no workspace for a pairing that does not exist', async () => {
    expect(await ensureWorkspace('ms-missing')).toBeUndefined();
  });

  it('rejects unknown people', async () => {
    const result = await approveMatch('nobody', 'p-sarah-chen', 50, { decidedBy: 'p-coordinator' });
    expect(result).toEqual({ ok: false, reason: 'not-found' });
  });

  it('refuses to double-pair a mentee who already has an active mentorship', async () => {
    const result = await approveMatch(PAIRED_MENTEE, OPEN_MENTOR, 91, {
      decidedBy: 'p-coordinator',
    });

    expect(result).toEqual({
      ok: false,
      reason: 'mentee-already-paired',
      existingMentorshipId: PAIRED_MENTEE_CURRENT_MENTORSHIP,
    });
  });

  it('reassigns a mentee when the current mentorship is named explicitly', async () => {
    const result = await approveMatch(PAIRED_MENTEE, OPEN_MENTOR, 91, {
      decidedBy: 'p-coordinator',
      reassignFromMentorshipId: PAIRED_MENTEE_CURRENT_MENTORSHIP,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected reassignment to succeed');
    expect(result.mentorship.mentorId).toBe(OPEN_MENTOR);
    expect(getMentorship(PAIRED_MENTEE_CURRENT_MENTORSHIP)!.status).toBe('completed');
  });

  it('refuses to pair a mentee with a mentor already at capacity', async () => {
    const result = await approveMatch(UNPAIRED_MENTEE, FULL_MENTOR, 80, {
      decidedBy: 'p-coordinator',
    });

    expect(result).toEqual({
      ok: false,
      reason: 'mentor-at-capacity',
      capacityUsed: 4,
      capacityTotal: 4,
    });
  });
});

describe('workspace mutations', () => {
  const id = 'ms-jenkins-chen';

  it('persists notes with a fresh timestamp', async () => {
    const before = getWorkspace(id)!.notesUpdatedAt;
    const updated = await updateNotes(id, 'Revised focus areas');

    expect(updated!.notes).toBe('Revised focus areas');
    expect(new Date(updated!.notesUpdatedAt).getTime()).toBeGreaterThanOrEqual(
      new Date(before).getTime(),
    );
  });

  it('treats completing an action item as pairing activity', async () => {
    const item = getWorkspace(id)!.actionItems.find((a) => !a.done)!;
    const staleActivity = new Date(Date.now() - 10 * 86_400_000).toISOString();
    getMentorship(id)!.lastActivityAt = staleActivity;

    await toggleActionItem(id, item.id);

    expect(getWorkspace(id)!.actionItems.find((a) => a.id === item.id)!.done).toBe(true);
    expect(computeHealth(getMentorship(id)!).daysInactive).toBe(0);
  });

  it('adds action items with an owner and optional due date', async () => {
    const item = await addActionItem(id, { text: 'Draft methods section', assigneeId: 'p-sarah-jenkins' });

    expect(item).not.toBeNull();
    expect(item!.done).toBe(false);
    expect(item!.dueAt).toBeNull();
    expect(getWorkspace(id)!.actionItems).toContainEqual(item);
  });

  it('returns null for an unknown workspace', async () => {
    expect(await updateNotes('nope', 'x')).toBeNull();
    expect(await addActionItem('nope', { text: 'x', assigneeId: 'y' })).toBeNull();
  });
});

describe('notifications, insights and connections', () => {
  it('marks every notification for a role read', async () => {
    expect(getUnreadCount('mentee')).toBeGreaterThan(0);
    await markAllNotificationsRead('mentee');

    expect(getUnreadCount('mentee')).toBe(0);
    expect(getNotifications('mentee').every((n) => n.read)).toBe(true);
  });

  it('dismissing an insight removes it from the role feed', async () => {
    const insight = getInsights('mentee')[0]!;
    await dismissInsight(insight.id);

    expect(getInsights('mentee').map((i) => i.id)).not.toContain(insight.id);
  });

  it('updates a connection status', async () => {
    expect((await updateConnection('nc-1', 'pending'))!.status).toBe('pending');
    expect(await updateConnection('missing', 'connected')).toBeNull();
  });
});

describe('research', () => {
  it('creates projects at the top of the owner list', async () => {
    const project = await createResearchProject({
      ownerId: 'p-sarah-jenkins',
      title: 'Sepsis prediction in low-resource ICUs',
    });

    expect(project.stage).toBe('IRB Pending');
    expect(project.ownerId).toBe('p-sarah-jenkins');
  });
});

describe('scheduling conflicts', () => {
  // Dr. Sarah Chen mentors three different mentees across three separate
  // pairings, so she is a real case of "one person, several mentorships".
  const FIRST = 'ms-jenkins-chen';
  const SECOND = 'ms-mchen-chen';

  it('books a session with no existing meetings', async () => {
    const result = await scheduleMeeting({
      mentorshipId: FIRST,
      title: 'Kickoff',
      startsAt: '2026-09-01T14:00:00.000Z',
      durationMin: 30,
    });

    expect(result.ok).toBe(true);
  });

  it('rejects an overlapping time for the same mentor in a different pairing', async () => {
    await scheduleMeeting({
      mentorshipId: FIRST,
      title: 'Kickoff',
      startsAt: '2026-09-01T14:00:00.000Z',
      durationMin: 30,
    });

    const result = await scheduleMeeting({
      mentorshipId: SECOND,
      title: 'Check-in',
      startsAt: '2026-09-01T14:15:00.000Z',
      durationMin: 30,
    });

    expect(result.ok).toBe(false);
    if (!result.ok && result.reason === 'conflict') {
      expect(result.role).toBe('mentor');
      expect(result.personId).toBe('p-sarah-chen');
    } else {
      throw new Error('expected a conflict result');
    }
  });

  it('allows a session immediately after the first one ends', async () => {
    await scheduleMeeting({
      mentorshipId: FIRST,
      title: 'Kickoff',
      startsAt: '2026-09-01T14:00:00.000Z',
      durationMin: 30,
    });

    const result = await scheduleMeeting({
      mentorshipId: SECOND,
      title: 'Check-in',
      startsAt: '2026-09-01T14:30:00.000Z',
      durationMin: 30,
    });

    expect(result.ok).toBe(true);
  });

  it('reports unknown mentorships distinctly from a conflict', async () => {
    const result = await scheduleMeeting({
      mentorshipId: 'ms-does-not-exist',
      title: 'Kickoff',
      startsAt: '2026-09-01T14:00:00.000Z',
    });

    expect(result).toEqual({ ok: false, reason: 'not-found' });
  });
});

describe('createPerson', () => {
  it('stamps appliedAt on every new record', async () => {
    const person = await createPerson({
      name: 'New Mentee',
      role: 'mentee',
      programmeId: DEMO_PROGRAMME_ID,
      email: 'new-mentee@ghmp.health',
    });
    expect(person.appliedAt).toBeDefined();
    expect(Number.isNaN(Date.parse(person.appliedAt!))).toBe(false);
  });

  it('persists a caller-supplied coordinator assignment instead of discarding it', async () => {
    const person = await createPerson({
      name: 'Assigned Mentor',
      role: 'mentor',
      programmeId: DEMO_PROGRAMME_ID,
      email: 'assigned-mentor@ghmp.health',
      assignedCoordinatorId: 'p-priya-raman',
    });

    expect(person.assignedCoordinatorId).toBe('p-priya-raman');
    expect(getPeopleAssignedTo(DEMO_PROGRAMME_ID, 'p-priya-raman').some((p) => p.id === person.id)).toBe(true);
  });

  it('keeps a caller-supplied mentor capacity instead of forcing the default', async () => {
    const person = await createPerson({
      name: 'High Capacity Mentor',
      role: 'mentor',
      programmeId: DEMO_PROGRAMME_ID,
      email: 'high-capacity@ghmp.health',
      capacity: 12,
    });
    expect(person.capacity).toBe(12);
  });

  it('still defaults mentor capacity when the caller does not supply one', async () => {
    const person = await createPerson({
      name: 'Default Capacity Mentor',
      role: 'mentor',
      programmeId: DEMO_PROGRAMME_ID,
      email: 'default-capacity@ghmp.health',
    });
    expect(person.capacity).toBe(4);
  });
});

describe('anonymizePerson — the domain-model half of self-service account deletion', () => {
  it('clears name, email and location but keeps the role and id resolvable', async () => {
    const person = await createPerson({
      name: 'Wants To Be Forgotten',
      role: 'mentee',
      programmeId: DEMO_PROGRAMME_ID,
      email: 'forget-me@example.org',
      location: 'Nairobi',
    });

    await anonymizePerson(person.id);

    const after = getPerson(person.id);
    expect(after?.name).toBe('Deleted user');
    expect(after?.email).toBe(`deleted-${person.id}@ghmp.invalid`);
    expect(after?.location).toBe('Unknown');
    // A mentorship the other party is still in must keep resolving this id —
    // that's the whole reason this anonymizes instead of deleting the row.
    expect(after?.role).toBe('mentee');
    expect(after?.id).toBe(person.id);
  });
});
