import type { HealthBand, HealthResult, Mentorship } from './types';

/**
 * Mentorship health scoring.
 *
 * The design system calls for a single 0–100 figure that drives every ring,
 * chip and triage queue in the product. It is always derived — never stored —
 * so a mutation anywhere (a completed session, a met goal, a missed meeting)
 * is reflected consistently across every screen.
 *
 * Weights:
 *   cadence     30%  sessions completed against the plan
 *   goals       25%  goals met against goals set
 *   engagement  20%  message volume over the last 30 days
 *   recency     15%  how long since the pair last interacted
 *   reliability 10%  missed meetings and moderation flags
 */
export const HEALTH_WEIGHTS = {
  cadence: 0.3,
  goals: 0.25,
  engagement: 0.2,
  recency: 0.15,
  reliability: 0.1,
} as const;

/** Below this, a pair enters the coordinator intervention queue. */
export const AT_RISK_THRESHOLD = 43;
/** At or above this, a pair is considered healthy. */
export const HEALTHY_THRESHOLD = 80;

/** Messages per 30 days at which engagement is considered saturated. */
const ENGAGEMENT_TARGET = 24;
/** Days of silence tolerated before recency starts to decay. */
const RECENCY_GRACE_DAYS = 3;
/** Days of silence at which recency reaches zero. */
const RECENCY_FLOOR_DAYS = 30;
/**
 * Days a new pairing has to settle in. A pair made today has no sessions,
 * goals or messages yet, which used to score it 25 and put every fresh match
 * (a whole year's upload at once) straight into the intervention queue.
 * Until then those three count as on track; real progress still raises them.
 */
export const NEW_PAIR_GRACE_DAYS = 14;
const SETTLING_IN = 70;

const clamp = (n: number, min = 0, max = 100) => Math.min(max, Math.max(min, n));

export function daysSince(isoDate: string, now = Date.now()): number {
  return Math.max(0, (now - new Date(isoDate).getTime()) / 86_400_000);
}

export function bandFor(score: number): HealthBand {
  if (score >= HEALTHY_THRESHOLD) return 'healthy';
  if (score >= AT_RISK_THRESHOLD) return 'steady';
  return 'at-risk';
}

export function bandLabel(band: HealthBand): string {
  return band === 'healthy' ? 'Healthy' : band === 'steady' ? 'Steady' : 'At Risk';
}

/**
 * Ring/chip colour per the design system: green above 80, blue 43–80,
 * orange below 43.
 */
export function bandColorVar(band: HealthBand): string {
  return band === 'healthy'
    ? 'rgb(var(--secondary))'
    : band === 'steady'
      ? 'rgb(var(--info))'
      : 'rgb(var(--risk))';
}

function recencyScore(days: number): number {
  if (days <= RECENCY_GRACE_DAYS) return 100;
  if (days >= RECENCY_FLOOR_DAYS) return 0;
  const span = RECENCY_FLOOR_DAYS - RECENCY_GRACE_DAYS;
  return clamp(100 - (days - RECENCY_GRACE_DAYS) * (100 / span));
}

export function computeHealth(m: Mentorship, now = Date.now()): HealthResult {
  const inactive = daysSince(m.lastActivityAt, now);

  const settling = daysSince(m.startedAt, now) < NEW_PAIR_GRACE_DAYS;
  const floor = (n: number) => (settling ? Math.max(n, SETTLING_IN) : n);
  const cadence = floor(m.sessionsPlanned > 0 ? clamp((m.sessionsCompleted / m.sessionsPlanned) * 100) : 70);
  const goals = floor(m.goalsTotal > 0 ? clamp((m.goalsCompleted / m.goalsTotal) * 100) : 70);
  const engagement = floor(clamp((m.messagesLast30d / ENGAGEMENT_TARGET) * 100));
  const recency = recencyScore(inactive);
  const reliability = clamp(100 - m.missedMeetings * 22 - m.flags.length * 15);

  const score = clamp(
    Math.round(
      cadence * HEALTH_WEIGHTS.cadence +
        goals * HEALTH_WEIGHTS.goals +
        engagement * HEALTH_WEIGHTS.engagement +
        recency * HEALTH_WEIGHTS.recency +
        reliability * HEALTH_WEIGHTS.reliability,
    ),
  );

  const band = bandFor(score);

  const factors: HealthResult['factors'] = [
    {
      label: 'Meeting cadence',
      delta: Math.round(cadence),
      detail: `${m.sessionsCompleted} of ${m.sessionsPlanned} planned sessions completed`,
    },
    {
      label: 'Goal completion',
      delta: Math.round(goals),
      detail: `${m.goalsCompleted} of ${m.goalsTotal} goals met`,
    },
    {
      label: 'Engagement',
      delta: Math.round(engagement),
      detail: `${m.messagesLast30d} messages exchanged in the last 30 days`,
    },
    {
      label: 'Recency',
      delta: Math.round(recency),
      detail:
        inactive < 1
          ? 'Active today'
          : `${Math.floor(inactive)} day${Math.floor(inactive) === 1 ? '' : 's'} since last activity`,
    },
    {
      label: 'Reliability',
      delta: Math.round(reliability),
      detail:
        m.missedMeetings === 0 && m.flags.length === 0
          ? 'No missed meetings'
          : `${m.missedMeetings} missed meeting${m.missedMeetings === 1 ? '' : 's'}${
              m.flags.length ? `, ${m.flags.length} flag raised` : ''
            }`,
    },
  ].sort((a, b) => a.delta - b.delta);

  return {
    score,
    band,
    label: bandLabel(band),
    factors,
    daysInactive: Math.floor(inactive),
  };
}

/** The single weakest contributor — what an intervention should target first. */
export function weakestFactor(health: HealthResult) {
  return health.factors[0];
}

/** Short triage sentence used in the intervention queue and mobile cards. */
export function riskSummary(m: Mentorship, health: HealthResult): string {
  if (m.flags.includes('flagged-communication')) return 'Flagged communication';
  if (m.missedMeetings >= 3) return `${m.missedMeetings} missed meetings`;
  if (health.daysInactive >= 7) return `${health.daysInactive} days inactive`;
  if (m.goalsTotal > 0 && m.goalsCompleted / m.goalsTotal < 0.4) return 'Goal progress stalled';
  return 'Below engagement target';
}
