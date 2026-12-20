import { describe, expect, it } from 'vitest';
import {
  AT_RISK_THRESHOLD,
  HEALTHY_THRESHOLD,
  bandFor,
  bandLabel,
  computeHealth,
  daysSince,
  riskSummary,
  weakestFactor,
} from '@/lib/health';
import type { Mentorship } from '@/lib/types';

const NOW = Date.parse('2025-06-01T12:00:00.000Z');
const daysBefore = (n: number) => new Date(NOW - n * 86_400_000).toISOString();

function mentorship(overrides: Partial<Mentorship> = {}): Mentorship {
  return {
    id: 'ms-test',
    programmeId: 'prog-test',
    mentorId: 'p-mentor',
    menteeId: 'p-mentee',
    track: 'Test Track',
    startedAt: daysBefore(200),
    status: 'active',
    sessionsCompleted: 10,
    sessionsPlanned: 10,
    messagesLast30d: 30,
    lastActivityAt: daysBefore(0),
    goalsCompleted: 6,
    goalsTotal: 6,
    missedMeetings: 0,
    flags: [],
    clinicalHealth: 90,
    researchProgress: 85,
    ...overrides,
  };
}

describe('daysSince', () => {
  it('never returns a negative value for future timestamps', () => {
    expect(daysSince(new Date(NOW + 86_400_000).toISOString(), NOW)).toBe(0);
  });

  it('measures elapsed days', () => {
    expect(daysSince(daysBefore(5), NOW)).toBeCloseTo(5, 5);
  });
});

describe('bandFor', () => {
  it('maps scores onto the three triage bands', () => {
    expect(bandFor(HEALTHY_THRESHOLD)).toBe('healthy');
    expect(bandFor(HEALTHY_THRESHOLD - 1)).toBe('steady');
    expect(bandFor(AT_RISK_THRESHOLD)).toBe('steady');
    expect(bandFor(AT_RISK_THRESHOLD - 1)).toBe('at-risk');
  });

  it('labels each band for the UI', () => {
    expect(bandLabel('healthy')).toBe('Healthy');
    expect(bandLabel('steady')).toBe('Steady');
    expect(bandLabel('at-risk')).toBe('At Risk');
  });
});

describe('computeHealth', () => {
  it('scores a fully on-track pairing at 100', () => {
    const health = computeHealth(mentorship(), NOW);
    expect(health.score).toBe(100);
    expect(health.band).toBe('healthy');
    expect(health.daysInactive).toBe(0);
  });

  it('clamps to the 0–100 range for a collapsed pairing', () => {
    const health = computeHealth(
      mentorship({
        sessionsCompleted: 0,
        messagesLast30d: 0,
        goalsCompleted: 0,
        lastActivityAt: daysBefore(60),
        missedMeetings: 6,
        flags: ['flagged-communication'],
      }),
      NOW,
    );
    expect(health.score).toBe(0);
    expect(health.band).toBe('at-risk');
  });

  it('decays with inactivity, and tolerates a short gap', () => {
    const fresh = computeHealth(mentorship({ lastActivityAt: daysBefore(2) }), NOW);
    const stale = computeHealth(mentorship({ lastActivityAt: daysBefore(20) }), NOW);

    expect(fresh.score).toBe(100);
    expect(stale.score).toBeLessThan(fresh.score);
  });

  it('weights cadence more heavily than reliability', () => {
    const missedCadence = computeHealth(mentorship({ sessionsCompleted: 0 }), NOW);
    const missedMeetings = computeHealth(mentorship({ missedMeetings: 2 }), NOW);

    expect(missedCadence.score).toBeLessThan(missedMeetings.score);
  });

  it('orders factors weakest first so the coach can target one', () => {
    const health = computeHealth(mentorship({ messagesLast30d: 0 }), NOW);
    expect(weakestFactor(health)?.label).toBe('Engagement');
    expect(health.factors[0]!.delta).toBeLessThanOrEqual(health.factors[1]!.delta);
  });
});

describe('riskSummary', () => {
  it('surfaces a moderation flag ahead of everything else', () => {
    const m = mentorship({
      flags: ['flagged-communication'],
      missedMeetings: 4,
      lastActivityAt: daysBefore(30),
    });
    expect(riskSummary(m, computeHealth(m, NOW))).toBe('Flagged communication');
  });

  it('reports missed meetings, then inactivity, then goal stall', () => {
    const missed = mentorship({ missedMeetings: 3 });
    expect(riskSummary(missed, computeHealth(missed, NOW))).toBe('3 missed meetings');

    const inactive = mentorship({ lastActivityAt: daysBefore(9) });
    expect(riskSummary(inactive, computeHealth(inactive, NOW))).toBe('9 days inactive');

    const stalled = mentorship({ goalsCompleted: 1, goalsTotal: 6 });
    expect(riskSummary(stalled, computeHealth(stalled, NOW))).toBe('Goal progress stalled');
  });
});

describe('a new pairing', () => {
  const fresh = (days: number) =>
    mentorship({
      startedAt: daysBefore(days),
      lastActivityAt: daysBefore(days),
      sessionsCompleted: 0,
      sessionsPlanned: 8,
      messagesLast30d: 0,
      goalsCompleted: 0,
      goalsTotal: 6,
    });

  it('is not flagged for intervention the day it is made', () => {
    expect(computeHealth(fresh(0), NOW).band).not.toBe('at-risk');
  });

  it('is flagged once two weeks pass with nothing happening', () => {
    expect(computeHealth(fresh(15), NOW).band).toBe('at-risk');
  });

  it('still counts real progress made while settling in', () => {
    const busy = mentorship({ startedAt: daysBefore(5), sessionsCompleted: 8, sessionsPlanned: 8 });
    expect(computeHealth(busy, NOW).factors.find((f) => f.label === 'Meeting cadence')!.delta).toBe(100);
  });
});
