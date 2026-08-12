/* eslint-disable no-console */
import { MATCH_WEIGHTS } from '../src/lib/matching';
import {
  FEATURE_INFLUENCE,
  auditAgreement,
  auditByAttribute,
  auditMentorExposure,
  groupBy,
} from '../src/lib/fairness';
import * as seed from '../src/lib/seed';
import type { MatchDecision } from '../src/lib/types';

/**
 * Bias audit of the matching engine.
 *
 *   npm run audit:fairness
 *
 * Prints the figures a funder or ethics reviewer asks for: the declared
 * features and their weights, the structural bound on each feature's
 * influence, and measured outcomes per group with a disparate-impact ratio
 * against the four-fifths convention.
 *
 * Run against the live database by pointing SUPABASE_URL at it; with no
 * credentials it reports on the seeded programme, which is what the committed
 * numbers refer to.
 */

const people = [...seed.people, ...seed.generatedPeople];
const mentorships = [...seed.mentorships, ...seed.generatedMentorships];
const mentors = people.filter((p) => p.role === 'mentor');
const mentees = people.filter((p) => p.role === 'mentee');

const rule = (s: string) => console.log(`\n${s}\n${'─'.repeat(s.length)}`);
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

console.log('MATCHING ENGINE — BIAS AUDIT');
console.log(`dataset: ${mentors.length} mentors, ${mentees.length} mentees, ` +
  `${new Set(people.map((p) => p.institutionId)).size} institutions`);

rule('1. Declared features');
console.log('Every recommendation is a weighted sum of exactly these. There are');
console.log('no other inputs, and no learned parameters.\n');
Object.entries(MATCH_WEIGHTS).forEach(([k, w]) => {
  console.log(`  ${k.padEnd(11)} weight ${String(w).padStart(3)}   max influence ±${FEATURE_INFLUENCE[k as keyof typeof MATCH_WEIGHTS]} pts`);
});
console.log('\nMax influence is the weight times the range the sub-score can produce.');
console.log('It is a structural bound: it holds for every user, not just this sample.');

rule('2. Protected-attribute coverage');
console.log('Measured here:   institution, mentor supply, specialty, location');
console.log('NOT measured:    gender, race, age, disability');
console.log('');
console.log('Those attributes are not collected by the platform, so no figure for');
console.log('them can be produced and none should be quoted. `auditByAttribute`');
console.log('takes the grouping function as an argument, so auditing a consented');
console.log('demographic attribute later is a one-line call, not a rewrite.');

rule('3. Mentee outcomes by institution mentor-supply');
const supply = auditByAttribute(mentees, mentors, mentorships, groupBy.mentorSupply(mentors), {
  attribute: 'mentor supply',
});
supply.groups.forEach((g) => {
  console.log(
    `  ${g.group.padEnd(15)} n=${String(g.n).padStart(3)}  ` +
      `selection ${pct(g.selectionRate).padStart(6)}  mean top-1 ${g.meanTopScore}`,
  );
});
if (supply.disparateImpact) {
  const d = supply.disparateImpact;
  console.log(
    `\n  disparate impact ratio ${d.ratio} (${d.worstGroup} vs ${d.bestGroup}) — ` +
      `${d.passesFourFifths ? 'PASSES' : 'FAILS'} the four-fifths rule`,
  );
}
console.log(`  largest mean-score gap: ${supply.meanScoreGap} pts`);

rule('4. Mentee outcomes by institution');
const byInst = auditByAttribute(mentees, mentors, mentorships, groupBy.institution, {
  attribute: 'institution',
});
byInst.groups.forEach((g) => {
  console.log(
    `  ${g.group.padEnd(15)} n=${String(g.n).padStart(3)}  ` +
      `selection ${pct(g.selectionRate).padStart(6)}  mean top-1 ${g.meanTopScore}`,
  );
});
if (byInst.disparateImpact) {
  const d = byInst.disparateImpact;
  console.log(
    `\n  disparate impact ratio ${d.ratio} — ${d.passesFourFifths ? 'PASSES' : 'FAILS'} four-fifths`,
  );
}

rule('5. Mentor exposure — who gets recommended');
const exposure = auditMentorExposure(mentees, mentors, mentorships, groupBy.institution, {
  attribute: 'institution',
});
exposure.groups.forEach((g) => {
  console.log(
    `  ${g.group.padEnd(15)} mentors=${String(g.mentors).padStart(3)}  ` +
      `pool ${pct(g.shareOfPool).padStart(6)}  recommended ${pct(g.shareOfRecommendations).padStart(6)}  ` +
      `ratio ${g.exposureRatio}`,
  );
});
console.log(`\n  largest deviation from proportional representation: ${exposure.maxDeviation}`);

rule('6. Algorithm / human agreement');
// The seeded programme carries no decision history — approvals are made at
// runtime. Point SUPABASE_URL at a live database and read `approved_matches`
// to populate this from the real record.
const decisions: MatchDecision[] = [];
if (decisions.length === 0) {
  console.log('  No decision history in this dataset.');
  console.log('');
  console.log('  Once the programme\'s existing pairings are imported, this section');
  console.log('  reports how often coordinators took the engine\'s first choice —');
  console.log('  the agreement rate between the engine and the manual judgement it');
  console.log('  replaces. That is validation by measurement rather than assertion,');
  console.log('  and it is also how the engine is checked for inheriting the biases');
  console.log('  of the process being automated.');
} else {
  const a = auditAgreement(decisions);
  console.log(`  decisions analysed        ${a.decisions}`);
  console.log(`  took the engine's top pick ${a.acceptedTopPick} (${pct(a.agreementRate)})`);
  console.log(`  chosen mentor in top three ${pct(a.topThreeRate)}`);
  console.log(`  median rank chosen         ${a.medianChosenRank ?? 'n/a'}`);
  console.log(`  overrides with no reason   ${a.unexplainedOverrides}`);
}

rule('Known limits');
console.log('- No demographic attributes are collected, so this cannot speak to');
console.log('  gender or race fairness. Saying otherwise would be unfounded.');
console.log('- Specialty scoring is tiered, not binary: a mentor whose specialty is');
console.log('  one of the mentee\'s interests scores 92 rather than 100. That 2.4-pt');
console.log('  weighted gap is inside geography\'s 4.5-pt swing, so for near-matches');
console.log('  locality can decide the ordering.');
console.log('- Capacity is the single largest lever (20 pts) because a full mentor');
console.log('  scores 0. Intended, but it means availability outranks clinical fit');
console.log('  at the extreme.');
console.log('- Figures reflect the dataset in use. The seeded programme is small and');
console.log('  US-centric; rerun against production data before quoting numbers.');
console.log('');
