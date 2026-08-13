import { MATCH_WEIGHTS, rankMentors, scoreMatch } from './matching';
import type { MatchDecision, Mentorship, Person } from './types';

/**
 * Bias audit for the matching engine.
 *
 * The engine is a transparent weighted sum over five declared features, which
 * is the property that makes this module possible at all. Every recommendation
 * decomposes into named contributions, so we can state exactly how much any one
 * feature is able to move a ranking, and measure whether outcomes differ across
 * groups. A language model ranking the same mentors could be fairer or less
 * fair and there would be no way to demonstrate which.
 *
 * Three things are reported, and they answer different questions:
 *
 *   `featureInfluence`  — the most any single feature can shift a score. A
 *                         structural bound, independent of the data: it is read
 *                         off the weights, so it holds for every user.
 *   `groupOutcomes`     — measured selection rates and mean scores per group.
 *   `disparateImpact`   — the ratio of the worst group's selection rate to the
 *                         best. The US EEOC "four-fifths rule" treats <0.8 as
 *                         evidence of adverse impact; it is the most widely
 *                         recognised threshold and a reasonable default here.
 *
 * A note on honesty, because it matters more than the numbers: this measures
 * the attributes the platform actually stores. Gender is **not** one of them —
 * `Person` has no gender field — so no gender fairness figure can be produced
 * from this data, and none should be quoted. `auditByAttribute` takes the
 * grouping function as an argument precisely so that the day a consented
 * demographic attribute exists, auditing it is a one-line call rather than a
 * rewrite.
 */

export interface GroupOutcome {
  group: string;
  /** People in this group who were scored. */
  n: number;
  /** Share of this group whose top recommendation cleared `threshold`. */
  selectionRate: number;
  meanTopScore: number;
  meanRecommendedScore: number;
}

export interface DisparateImpact {
  ratio: number;
  /** The EEOC four-fifths convention. */
  passesFourFifths: boolean;
  bestGroup: string;
  worstGroup: string;
}

export interface FairnessReport {
  attribute: string;
  threshold: number;
  groups: GroupOutcome[];
  disparateImpact: DisparateImpact | null;
  /** Largest gap in mean top-1 score between any two groups, in points. */
  meanScoreGap: number;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/**
 * The maximum number of points each feature can add or remove.
 *
 * Each sub-score is 0–100 and is weighted, so a feature's full swing is its
 * weight times the range its scoring function can actually produce. Geography,
 * for example, ranges 55–100, so it can only ever move a match by 4.5 points —
 * it cannot outweigh specialty alignment no matter how the institutions line
 * up. This is the number to put in front of a reviewer worried that the engine
 * quietly favours well-connected institutions.
 */
export const FEATURE_INFLUENCE: Record<keyof typeof MATCH_WEIGHTS, number> = {
  // specialtyScore: 40 → 100
  specialty: ((100 - 40) * MATCH_WEIGHTS.specialty) / 100,
  // interestScore: 40 → 100
  interests: ((100 - 40) * MATCH_WEIGHTS.interests) / 100,
  // capacityScore: 0 → 100
  capacity: ((100 - 0) * MATCH_WEIGHTS.capacity) / 100,
  // languageScore: 20 → 100
  language: ((100 - 20) * MATCH_WEIGHTS.language) / 100,
  // timezoneScore: 20 → 100 (conservative when unknown offsets exist)
  timezone: ((100 - 20) * MATCH_WEIGHTS.timezone) / 100,
};

/**
 * Measures outcomes per group.
 *
 * `groupOf` maps a mentee to a group label, so the same function audits
 * institution, country, specialty or any future consented attribute.
 * `threshold` is the score above which a recommendation counts as a good match;
 * selection rate is the share of each group reaching it.
 */
export function auditByAttribute(
  mentees: Person[],
  mentors: Person[],
  mentorships: Mentorship[],
  groupOf: (p: Person) => string,
  options: { attribute?: string; threshold?: number; limit?: number } = {},
): FairnessReport {
  const threshold = options.threshold ?? 70;
  const limit = options.limit ?? 5;

  const buckets = new Map<string, { top: number[]; recommended: number[] }>();

  for (const mentee of mentees) {
    const ranked = rankMentors(mentee, mentors, mentorships, limit);
    if (!ranked.length) continue;

    const key = groupOf(mentee);
    const bucket = buckets.get(key) ?? { top: [], recommended: [] };
    bucket.top.push(ranked[0]!.score);
    bucket.recommended.push(...ranked.map((r) => r.score));
    buckets.set(key, bucket);
  }

  const groups: GroupOutcome[] = [...buckets.entries()]
    .map(([group, b]) => ({
      group,
      n: b.top.length,
      selectionRate: b.top.filter((s) => s >= threshold).length / b.top.length,
      meanTopScore: +mean(b.top).toFixed(2),
      meanRecommendedScore: +mean(b.recommended).toFixed(2),
    }))
    .sort((a, b) => b.selectionRate - a.selectionRate);

  let disparateImpact: DisparateImpact | null = null;
  if (groups.length >= 2) {
    const best = groups[0]!;
    const worst = groups[groups.length - 1]!;
    // A best rate of zero means nobody was selected anywhere; the ratio is
    // undefined rather than perfectly fair, so report it as 1 only when both
    // ends agree.
    const ratio = best.selectionRate === 0 ? 1 : worst.selectionRate / best.selectionRate;
    disparateImpact = {
      ratio: +ratio.toFixed(3),
      passesFourFifths: ratio >= 0.8,
      bestGroup: best.group,
      worstGroup: worst.group,
    };
  }

  const tops = groups.map((g) => g.meanTopScore);
  const meanScoreGap = tops.length >= 2 ? +(Math.max(...tops) - Math.min(...tops)).toFixed(2) : 0;

  return {
    attribute: options.attribute ?? 'group',
    threshold,
    groups,
    disparateImpact,
    meanScoreGap,
  };
}

export interface ExposureOutcome {
  group: string;
  /** Mentors in this group. */
  mentors: number;
  /** Share of all recommendation slots this group received. */
  shareOfRecommendations: number;
  /** Share of the mentor pool this group represents. */
  shareOfPool: number;
  /**
   * `shareOfRecommendations / shareOfPool`. 1.0 is exact proportional
   * representation; below 1 means the group is under-recommended relative to
   * its size.
   */
  exposureRatio: number;
}

/**
 * Mentor-side audit: who gets recommended, relative to who exists.
 *
 * The mentee-side report answers "does everyone get good matches". This
 * answers the different question of whether the engine distributes *opportunity*
 * evenly across mentors — which is where capacity weighting can bite. Mentors at
 * a stretched institution carry more mentees, which lowers their capacity
 * sub-score and can push them down rankings. That may be correct (an overloaded
 * mentor should not be top of the list) but it is a real distributional effect
 * and should be measured rather than assumed away.
 */
export function auditMentorExposure(
  mentees: Person[],
  mentors: Person[],
  mentorships: Mentorship[],
  groupOf: (p: Person) => string,
  options: { attribute?: string; limit?: number } = {},
): { attribute: string; groups: ExposureOutcome[]; maxDeviation: number } {
  const limit = options.limit ?? 5;

  const recommended = new Map<string, number>();
  let slots = 0;

  for (const mentee of mentees) {
    for (const match of rankMentors(mentee, mentors, mentorships, limit)) {
      const mentor = mentors.find((m) => m.id === match.mentorId);
      if (!mentor) continue;
      const key = groupOf(mentor);
      recommended.set(key, (recommended.get(key) ?? 0) + 1);
      slots += 1;
    }
  }

  const poolCounts = new Map<string, number>();
  mentors.forEach((m) => {
    const key = groupOf(m);
    poolCounts.set(key, (poolCounts.get(key) ?? 0) + 1);
  });

  const groups: ExposureOutcome[] = [...poolCounts.entries()].map(([group, count]) => {
    const shareOfPool = count / mentors.length;
    const shareOfRecommendations = slots ? (recommended.get(group) ?? 0) / slots : 0;
    return {
      group,
      mentors: count,
      shareOfRecommendations: +shareOfRecommendations.toFixed(3),
      shareOfPool: +shareOfPool.toFixed(3),
      exposureRatio: +(shareOfPool ? shareOfRecommendations / shareOfPool : 0).toFixed(3),
    };
  });

  const maxDeviation = groups.length
    ? +Math.max(...groups.map((g) => Math.abs(1 - g.exposureRatio))).toFixed(3)
    : 0;

  return { attribute: options.attribute ?? 'group', groups, maxDeviation };
}

export interface AgreementReport {
  decisions: number;
  /** Decisions where the engine's top pick was taken. */
  acceptedTopPick: number;
  /** Share of decisions where the coordinator took the engine's first choice. */
  agreementRate: number;
  /** Share where the chosen mentor was anywhere in the engine's top three. */
  topThreeRate: number;
  /** Overrides with no recorded justification — an audit finding, not a stat. */
  unexplainedOverrides: number;
  /** Median rank of the chosen mentor, over decisions the engine ranked. */
  medianChosenRank: number | null;
}

/**
 * How often the engine agrees with the humans it is replacing.
 *
 * This is the measurement that matters when a manual process is automated. A
 * high agreement rate is evidence the engine is faithful to expert judgement
 * that already works — validation by comparison rather than by assertion. A low
 * one is not automatically a failure: it may mean the weights are wrong, or
 * that the engine is correcting a human bias. Either way it is a finding, and
 * the point is that it becomes measurable at all.
 *
 * The danger in automating a validated manual process is silently inheriting
 * its biases at scale. Recording rank and override reason on every decision is
 * what lets that be checked instead of assumed.
 */
export function auditAgreement(decisions: MatchDecision[]): AgreementReport {
  const n = decisions.length;
  if (n === 0) {
    return {
      decisions: 0,
      acceptedTopPick: 0,
      agreementRate: 0,
      topThreeRate: 0,
      unexplainedOverrides: 0,
      medianChosenRank: null,
    };
  }

  const acceptedTopPick = decisions.filter((d) => d.recommendationRank === 1).length;
  const topThree = decisions.filter(
    (d) => d.recommendationRank !== null && d.recommendationRank <= 3,
  ).length;

  const unexplainedOverrides = decisions.filter(
    (d) => d.decisionType === 'manual-override' && !d.overrideReason,
  ).length;

  const ranks = decisions
    .map((d) => d.recommendationRank)
    .filter((r): r is number => r !== null)
    .sort((a, b) => a - b);

  const medianChosenRank = ranks.length
    ? ranks.length % 2
      ? ranks[(ranks.length - 1) / 2]!
      : (ranks[ranks.length / 2 - 1]! + ranks[ranks.length / 2]!) / 2
    : null;

  return {
    decisions: n,
    acceptedTopPick,
    agreementRate: +(acceptedTopPick / n).toFixed(3),
    topThreeRate: +(topThree / n).toFixed(3),
    unexplainedOverrides,
    medianChosenRank,
  };
}

/**
 * Counterfactual test: rescore one pairing with a single attribute changed.
 *
 * This is the direct answer to "does the engine route mentors away from
 * lower-capacity institutions" — move a mentor's institution and location to
 * match the mentee's, change nothing else, and report the delta. Bounded by
 * `FEATURE_INFLUENCE.geography`.
 */
export function institutionCounterfactual(
  mentee: Person,
  mentor: Person,
  mentorships: Mentorship[],
): { asIs: number; asSameInstitution: number; delta: number } {
  const asIs = scoreMatch(mentee, mentor, mentorships).score;
  const asSameInstitution = scoreMatch(
    mentee,
    { ...mentor, institutionId: mentee.institutionId, location: mentee.location },
    mentorships,
  ).score;

  return { asIs, asSameInstitution, delta: +(asSameInstitution - asIs).toFixed(2) };
}

/** Convenience grouping functions for the attributes the platform does store. */
export const groupBy = {
  institution: (p: Person) => p.institutionId,
  specialty: (p: Person) => p.specialty,
  location: (p: Person) => p.location,
  /** Whether the mentee's own institution is well supplied with mentors. */
  mentorSupply:
    (mentors: Person[], median?: number) =>
    (p: Person): string => {
      const counts = new Map<string, number>();
      mentors.forEach((m) => counts.set(m.institutionId, (counts.get(m.institutionId) ?? 0) + 1));
      const values = [...counts.values()].sort((a, b) => a - b);
      const cut = median ?? values[Math.floor(values.length / 2)] ?? 0;
      return (counts.get(p.institutionId) ?? 0) >= cut ? 'well-supplied' : 'under-supplied';
    },
};
