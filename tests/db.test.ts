import { beforeEach, describe, expect, it } from 'vitest';
import {
  __resetStore,
  addActionItem,
  advanceMilestone,
  approveMatch,
  createResearchProject,
  decideGoal,
  dismissInsight,
  getAtRiskMentorships,
  getGoalsForMentee,
  getInsights,
  getMentorship,
  getMentorshipsForMentor,
  getMilestones,
  getNotifications,
  getPendingGoalsForMentor,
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
  it('opens an active mentorship for the approved pair', async () => {
    const before = programmeSnapshot(DEMO_PROGRAMME_ID).activePairs;
    const result = await approveMatch('p-sarah-jenkins', 'p-miriam-sterling', 91, {
      decidedBy: 'p-coordinator',
    });

    expect(result).not.toBeNull();
    expect(result!.mentorship.status).toBe('active');
    expect(getMentorshipsForMentor('p-miriam-sterling')).toContainEqual(result!.mentorship);
    expect(programmeSnapshot(DEMO_PROGRAMME_ID).activePairs).toBe(before + 1);
  });

  it('rejects unknown people', async () => {
    expect(await approveMatch('nobody', 'p-sarah-chen', 50, { decidedBy: 'p-coordinator' })).toBeNull();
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
