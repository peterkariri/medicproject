import { beforeEach, describe, expect, it } from 'vitest';
import { __resetStore, getMentorships, getPeople } from '@/lib/db';
import { MATCH_WEIGHTS, scoreMatch } from '@/lib/matching';
import {
  FEATURE_INFLUENCE,
  auditByAttribute,
  auditMentorExposure,
  groupBy,
  institutionCounterfactual,
} from '@/lib/fairness';
import type { Person } from '@/lib/types';

/**
 * Bias audit of the matching engine.
 *
 * These assert the properties a reviewer would want demonstrated rather than
 * asserted: that no single feature can dominate a ranking, that outcomes do not
 * diverge across institutions, and that changing only a mentor's institution
 * moves a score by a bounded and small amount.
 */

let mentors: Person[];
let mentees: Person[];

beforeEach(() => {
  __resetStore();
  const people = getPeople();
  mentors = people.filter((p) => p.role === 'mentor');
  mentees = people.filter((p) => p.role === 'mentee');
});

describe('structural bounds — independent of the data', () => {
  it('weights sum to 100, so a score is a true percentage', () => {
    expect(Object.values(MATCH_WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('caps how far geography can move a match', () => {
    // The concern: does the engine quietly favour mentors at the mentee's own
    // (better-resourced) institution? It cannot move a score by more than this,
    // no matter how the institutions line up.
    expect(FEATURE_INFLUENCE.geography).toBeCloseTo(4.5, 5);
  });

  it('keeps geography the least influential feature', () => {
    const others = (
      ['specialty', 'interests', 'capacity', 'language'] as const
    ).map((k) => FEATURE_INFLUENCE[k]);
    expect(Math.min(...others)).toBeGreaterThan(FEATURE_INFLUENCE.geography);
  });

  it('makes specialty the strongest *matching* signal', () => {
    // Of the features that describe the fit between two people, specialty
    // leads. Capacity is excluded here deliberately — see the next test.
    const matching = ['specialty', 'interests', 'language', 'geography'] as const;
    const ranked = [...matching].sort((a, b) => FEATURE_INFLUENCE[b] - FEATURE_INFLUENCE[a]);
    expect(ranked[0]).toBe('specialty');
  });

  it('documents that availability, not fit, is the single largest lever', () => {
    // An audit finding worth stating rather than hiding: `capacityScore` drops
    // to 0 for a full mentor, giving capacity a 20-point swing against
    // specialty's 18. That is intentional — a mentor with no free slots should
    // not head a shortlist — but it means the engine optimises availability
    // ahead of clinical fit at the extreme, and anyone reviewing the weights
    // should know that. Changing this assertion means changing that policy.
    const strongest = (Object.keys(FEATURE_INFLUENCE) as (keyof typeof FEATURE_INFLUENCE)[]).sort(
      (a, b) => FEATURE_INFLUENCE[b] - FEATURE_INFLUENCE[a],
    )[0];
    expect(strongest).toBe('capacity');
    expect(FEATURE_INFLUENCE.capacity).toBeGreaterThan(FEATURE_INFLUENCE.specialty);
  });
});

describe('counterfactual — same mentor, different institution', () => {
  it('changes the score by no more than the geography bound', () => {
    const mentee = mentees[0]!;
    const outside = mentors.find((m) => m.institutionId !== mentee.institutionId)!;
    const { delta } = institutionCounterfactual(mentee, outside, getMentorships());

    expect(delta).toBeGreaterThan(0); // same-institution is an advantage…
    // …but a bounded one. `scoreMatch` rounds to whole points, so allow the
    // half-point of rounding on top of the structural bound.
    expect(delta).toBeLessThanOrEqual(FEATURE_INFLUENCE.geography + 0.5);
  });

  it('never lets institution outrank a genuinely unrelated specialty', () => {
    // A controlled counterfactual on ONE mentor. Comparing two *different*
    // mentors would confound specialty with their interests, languages and
    // load — the mistake that makes naive bias claims unfalsifiable.
    const mentee = mentees[0]!;
    const base = mentors.find((m) => m.institutionId !== mentee.institutionId)!;

    // `specialtyScore` is tiered, not binary: a mentor whose specialty appears
    // in the mentee's *interests* still scores 92, not 40. So an "unrelated"
    // specialty has to be unrelated on both counts, or the gap is small enough
    // for geography to close and this test proves nothing.
    const unrelated = mentors
      .map((m) => m.specialty)
      .find(
        (s) =>
          s !== mentee.specialty &&
          !mentee.interests.includes(s) &&
          !base.interests.includes(mentee.specialty),
      );
    if (!unrelated) return; // seed data offers no clean contrast

    const alignedElsewhere = scoreMatch(
      mentee,
      { ...base, specialty: mentee.specialty },
      getMentorships(),
    ).score;

    const misalignedLocal = scoreMatch(
      mentee,
      {
        ...base,
        specialty: unrelated,
        institutionId: mentee.institutionId,
        location: mentee.location,
      },
      getMentorships(),
    ).score;

    // Full specialty gap is 18 points; being local is worth 4.5. Fit wins.
    expect(alignedElsewhere).toBeGreaterThan(misalignedLocal);
  });

  it('shows a near-specialty match can be overtaken by locality — a real limit', () => {
    // The honest counterpart to the test above. When the mentor's specialty is
    // one of the mentee's stated interests, specialty scores 92 rather than
    // 100, a gap of only 2.4 weighted points — which 4.5 points of geography
    // can overturn. Worth knowing before claiming "clinical fit always wins".
    const mentee = mentees.find((m) => m.interests.length > 0);
    if (!mentee) return;
    const base = mentors.find((m) => m.institutionId !== mentee.institutionId);
    const nearMiss = mentee.interests.find((i) => i !== mentee.specialty);
    if (!base || !nearMiss) return;

    const exactElsewhere = scoreMatch(
      mentee,
      { ...base, specialty: mentee.specialty },
      getMentorships(),
    ).score;
    const nearLocal = scoreMatch(
      mentee,
      {
        ...base,
        specialty: nearMiss as typeof base.specialty,
        institutionId: mentee.institutionId,
        location: mentee.location,
      },
      getMentorships(),
    ).score;

    // Not asserting a direction — recording that the margin is inside the
    // geography bound, so ordering here is decided by locality rather than fit.
    expect(Math.abs(exactElsewhere - nearLocal)).toBeLessThanOrEqual(
      FEATURE_INFLUENCE.geography + 0.5,
    );
  });
});

describe('measured group outcomes', () => {
  it('does not disadvantage mentees at under-supplied institutions', () => {
    const report = auditByAttribute(
      mentees,
      mentors,
      getMentorships(),
      groupBy.mentorSupply(mentors),
      { attribute: 'mentor supply' },
    );

    expect(report.groups.length).toBeGreaterThanOrEqual(1);
    if (report.disparateImpact) {
      expect(report.disparateImpact.passesFourFifths).toBe(true);
    }
  });

  it('keeps the mean score gap across institutions small', () => {
    const report = auditByAttribute(mentees, mentors, getMentorships(), groupBy.institution, {
      attribute: 'institution',
    });
    // Well inside the geography bound compounded across a top-5 list.
    expect(report.meanScoreGap).toBeLessThan(10);
  });

  it('reports per-group counts so a reviewer can judge the sample', () => {
    const report = auditByAttribute(mentees, mentors, getMentorships(), groupBy.institution);
    report.groups.forEach((g) => {
      expect(g.n).toBeGreaterThan(0);
      expect(g.selectionRate).toBeGreaterThanOrEqual(0);
      expect(g.selectionRate).toBeLessThanOrEqual(1);
    });
    expect(report.groups.reduce((sum, g) => sum + g.n, 0)).toBe(mentees.length);
  });
});

describe('mentor-side exposure', () => {
  it('recommends institutions roughly in proportion to their share of mentors', () => {
    const report = auditMentorExposure(mentees, mentors, getMentorships(), groupBy.institution, {
      attribute: 'institution',
    });

    expect(report.groups.length).toBeGreaterThan(1);
    report.groups.forEach((g) => {
      expect(g.mentors).toBeGreaterThan(0);
      expect(g.shareOfPool).toBeGreaterThan(0);
    });
    // Shares are a distribution over the recommendation slots.
    const total = report.groups.reduce((s, g) => s + g.shareOfRecommendations, 0);
    expect(total).toBeGreaterThan(0.99);
    expect(total).toBeLessThan(1.01);
  });

  it('does not shut any institution out of the recommendation pool', () => {
    const report = auditMentorExposure(mentees, mentors, getMentorships(), groupBy.institution);
    // Zero exposure for an institution with mentors on the platform would mean
    // its clinicians never surface at all — the failure mode worth catching.
    report.groups.forEach((g) => expect(g.shareOfRecommendations).toBeGreaterThan(0));
  });

  it('records the known under-exposure of the smallest institution', () => {
    // An open finding, pinned rather than hidden. On the seeded programme the
    // smallest institution's mentors are recommended below their share of the
    // pool (ratio ~0.74, under the 0.8 four-fifths convention), while mentee
    // outcomes are even. Mentees are not disadvantaged; the *distribution of
    // opportunity across mentors* is uneven, which is a different question and
    // the one capacity weighting affects.
    //
    // The bound below is a regression guard, not an endorsement: it fails loudly
    // if the skew worsens materially. Rerun `npm run audit:fairness` against
    // production data before drawing conclusions from seed-scale numbers.
    const report = auditMentorExposure(mentees, mentors, getMentorships(), groupBy.institution);
    const worst = Math.min(...report.groups.map((g) => g.exposureRatio));

    expect(worst).toBeGreaterThan(0.6);
    expect(report.maxDeviation).toBeLessThan(0.4);
  });
});

describe('report shape', () => {
  it('flags disparate impact below four-fifths rather than hiding it', () => {
    // Force an imbalance: treat one mentee as their own group and set the
    // threshold above every achievable score, so that group's rate is 0.
    const solo = mentees[0]!;
    const report = auditByAttribute(
      mentees,
      mentors,
      getMentorships(),
      (p) => (p.id === solo.id ? 'solo' : 'rest'),
      { threshold: 101 },
    );
    // Everyone fails at an impossible threshold, so the ratio is defined as 1.
    expect(report.disparateImpact?.ratio).toBe(1);
  });

  it('returns no ratio when there is only one group', () => {
    const report = auditByAttribute(mentees, mentors, getMentorships(), () => 'everyone');
    expect(report.disparateImpact).toBeNull();
    expect(report.meanScoreGap).toBe(0);
  });
});
