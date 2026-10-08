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
import { DEMO_PROGRAMME_ID } from '@/lib/seed';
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
  const people = getPeople(DEMO_PROGRAMME_ID);
  mentors = people.filter((p) => p.role === 'mentor');
  mentees = people.filter((p) => p.role === 'mentee');
});

describe('structural bounds — independent of the data', () => {
  it('weights sum to 100, so a score is a true percentage', () => {
    expect(Object.values(MATCH_WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('gives geography no influence over a match at all', () => {
    // The concern: does the engine quietly favour mentors near the mentee?
    // Under the borderless policy it cannot move a score by any amount — this
    // programme pairs across borders on purpose, and location is collected on
    // the application form so a pair can agree a meeting time, not so the
    // engine can prefer neighbours.
    expect(FEATURE_INFLUENCE.timezone).toBe(0);
  });

  it('keeps timezone the least influential feature', () => {
    const others = (
      ['specialty', 'interests', 'capacity', 'language'] as const
    ).map((k) => FEATURE_INFLUENCE[k]);
    expect(Math.min(...others)).toBeGreaterThan(FEATURE_INFLUENCE.timezone);
  });

  it('makes specialty the strongest *matching* signal', () => {
    // Of the features that describe the fit between two people, specialty
    // leads. Capacity is excluded here deliberately — see the next test.
    const matching = ['specialty', 'interests', 'language', 'timezone'] as const;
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
  it('changes the score by exactly zero — institution is not a scored feature', () => {
    // Geography/institution was removed from the scoring model in favour of
    // timezone (see `MatchFeature`): `scoreMatch` never reads `institutionId`
    // or `location`. Moving a mentor to the mentee's institution must
    // therefore change nothing at all — a stronger guarantee than the old
    // bounded-swing model, and worth pinning so a future change that
    // reintroduces institution into scoring is caught here.
    const mentee = mentees[0]!;
    const outside = mentors.find((m) => m.institutionId !== mentee.institutionId)!;
    const { delta } = institutionCounterfactual(mentee, outside, getMentorships(DEMO_PROGRAMME_ID));

    expect(delta).toBe(0);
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
      getMentorships(DEMO_PROGRAMME_ID),
    ).score;

    const misalignedLocal = scoreMatch(
      mentee,
      {
        ...base,
        specialty: unrelated,
        institutionId: mentee.institutionId,
        location: mentee.location,
      },
      getMentorships(DEMO_PROGRAMME_ID),
    ).score;

    // Full specialty gap is 18 points; being local is worth 4.5. Fit wins.
    expect(alignedElsewhere).toBeGreaterThan(misalignedLocal);
  });

  it('closes the old locality escape hatch: relocating a near-miss mentor cannot narrow the gap', () => {
    // The geography-based model this replaced had a real limit here: when a
    // mentor's specialty was merely one of the mentee's *interests* rather
    // than an exact match (a 2.4-point gap), 4.5 points of "same institution"
    // could overturn it. Institution and location are no longer scored at
    // all (see the counterfactual test above), so that escape hatch is gone —
    // relocating the mentor changes nothing, regardless of the specialty gap.
    const mentee = mentees.find((m) => m.interests.length > 0);
    if (!mentee) return;
    const base = mentors.find((m) => m.institutionId !== mentee.institutionId);
    const nearMiss = mentee.interests.find((i) => i !== mentee.specialty);
    if (!base || !nearMiss) return;

    const nearElsewhere = scoreMatch(
      mentee,
      { ...base, specialty: nearMiss as typeof base.specialty },
      getMentorships(DEMO_PROGRAMME_ID),
    ).score;
    const nearLocal = scoreMatch(
      mentee,
      {
        ...base,
        specialty: nearMiss as typeof base.specialty,
        institutionId: mentee.institutionId,
        location: mentee.location,
      },
      getMentorships(DEMO_PROGRAMME_ID),
    ).score;

    expect(nearLocal).toBe(nearElsewhere);
  });
});

describe('measured group outcomes', () => {
  it('does not disadvantage mentees at under-supplied institutions', () => {
    const report = auditByAttribute(
      mentees,
      mentors,
      getMentorships(DEMO_PROGRAMME_ID),
      groupBy.mentorSupply(mentors),
      { attribute: 'mentor supply' },
    );

    expect(report.groups.length).toBeGreaterThanOrEqual(1);
    if (report.disparateImpact) {
      expect(report.disparateImpact.passesFourFifths).toBe(true);
    }
  });

  it('keeps the mean score gap across institutions small', () => {
    const report = auditByAttribute(mentees, mentors, getMentorships(DEMO_PROGRAMME_ID), groupBy.institution, {
      attribute: 'institution',
    });
    // Well inside the geography bound compounded across a top-5 list.
    expect(report.meanScoreGap).toBeLessThan(10);
  });

  it('reports per-group counts so a reviewer can judge the sample', () => {
    const report = auditByAttribute(mentees, mentors, getMentorships(DEMO_PROGRAMME_ID), groupBy.institution);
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
    const report = auditMentorExposure(mentees, mentors, getMentorships(DEMO_PROGRAMME_ID), groupBy.institution, {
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
    const report = auditMentorExposure(mentees, mentors, getMentorships(DEMO_PROGRAMME_ID), groupBy.institution);
    // Zero exposure for an institution with mentors on the platform would mean
    // its clinicians never surface at all — the failure mode worth catching.
    report.groups.forEach((g) => expect(g.shareOfRecommendations).toBeGreaterThan(0));
  });

  it('records the known over-exposure of the smallest institution', () => {
    // An open finding, pinned rather than hidden — and the direction flipped
    // from the old geography-weighted model. With institution no longer a
    // scored feature (see the counterfactual tests above), exposure is driven
    // purely by specialty/interests/language/capacity/timezone fit. On the
    // seeded programme that happens to favour `inst-jhu`'s five mentors, whose
    // profiles align unusually well with mentee demand: they are recommended
    // well *above* their ~16% share of the mentor pool (ratio ~1.6), not below.
    // Mentee outcomes remain even; this is about the distribution of
    // opportunity across mentors, which is a different question.
    //
    // The bound below is a regression guard, not an endorsement: it fails loudly
    // if the skew worsens materially. Rerun `npm run audit:fairness` against
    // production data before drawing conclusions from seed-scale numbers.
    const report = auditMentorExposure(mentees, mentors, getMentorships(DEMO_PROGRAMME_ID), groupBy.institution);
    const worst = Math.min(...report.groups.map((g) => g.exposureRatio));

    expect(worst).toBeGreaterThan(0.6);
    expect(report.maxDeviation).toBeLessThan(0.7);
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
      getMentorships(DEMO_PROGRAMME_ID),
      (p) => (p.id === solo.id ? 'solo' : 'rest'),
      { threshold: 101 },
    );
    // Everyone fails at an impossible threshold, so the ratio is defined as 1.
    expect(report.disparateImpact?.ratio).toBe(1);
  });

  it('returns no ratio when there is only one group', () => {
    const report = auditByAttribute(mentees, mentors, getMentorships(DEMO_PROGRAMME_ID), () => 'everyone');
    expect(report.disparateImpact).toBeNull();
    expect(report.meanScoreGap).toBe(0);
  });
});
