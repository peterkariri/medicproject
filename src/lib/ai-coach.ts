import {
  getAtRiskMentorships,
  getConferences,
  getGrants,
  getInstitutions,
  getMentorships,
  getMentorshipsForMentee,
  getMentorshipsForMentor,
  getMilestones,
  getPendingGoalsForMentor,
  getPerson,
  getUpcomingMeetings,
  getWorkspace,
  platformStats,
  programmeSnapshot,
  scopeOf,
  specialtyDistribution,
  ALL_PROGRAMMES,
  type ProgrammeScope,
} from './db';
import { computeHealth, riskSummary, weakestFactor } from './health';
import { safetyCheck } from './ai-safety';
import type { Person, Role } from './types';

/**
 * The programme an oversight reply may draw on: every programme for an
 * admin, only the caller's own otherwise. Without this, a coordinator or
 * institution lead asking the coach about at-risk pairings or programme
 * health would get figures — and, worse, the names of the worst-performing
 * pair — from every programme on the platform, not just the one they oversee.
 */
const scopeFor = (user: Person, role: Role): ProgrammeScope =>
  scopeOf({ role, programmeId: user.programmeId });

/**
 * The AI Coach.
 *
 * Responses are generated deterministically from live platform state rather
 * than a language model, so the coach is always factually consistent with what
 * the user can see on screen, works offline, and costs nothing to run. The
 * shape of the interface is designed so an LLM-backed provider can be dropped
 * in behind `answer()` without touching any UI.
 *
 * Every entry point takes the signed-in `Person`. It used to resolve the
 * subject from a fixed seed id per role, which meant the coach briefed on the
 * demo account's mentorship no matter who was actually asking.
 */

export interface CoachReply {
  text: string;
  suggestions: string[];
}

const lastName = (name: string) => name.replace(/,.*$/, '').split(' ').slice(-1)[0] ?? name;

function pct(n: number) {
  return `${Math.round(n)}%`;
}

/** The high-need specialty with the least mentor supply, if any is short. */
function shortestSpecialty() {
  const rows = specialtyDistribution();
  const short = rows.filter((r) => r.highNeed);
  return (short.length ? short : rows).sort((a, b) => a.value - b.value)[0] ?? null;
}

/* -------------------------------------------------------------------------- */
/* Per-role briefings                                                          */
/* -------------------------------------------------------------------------- */

function menteeBriefing(me: Person): CoachReply {
  const pair = getMentorshipsForMentee(me.id)[0];
  if (!pair) {
    return {
      text: 'You have no active mentorship yet. The matching engine can propose a mentor aligned with your specialty and interests whenever you are ready.',
      suggestions: ['Find me a mentor', 'What should I focus on?'],
    };
  }

  const health = computeHealth(pair);
  const mentor = getPerson(pair.mentorId);
  const next = getUpcomingMeetings([pair.id], 1)[0];
  const milestone = getMilestones(me.id).find((m) => m.status === 'current');
  const ws = getWorkspace(pair.id);
  const openActions = ws?.actionItems.filter((a) => !a.done).length ?? 0;

  const lines = [
    `Your mentorship with ${mentor?.name ?? 'your mentor'} is at ${health.score}% — ${health.label.toLowerCase()}.`,
    milestone
      ? `Your current milestone is "${milestone.title}" (${milestone.progress}% complete, ${milestone.dueLabel.toLowerCase()}).`
      : 'You have no milestone in progress — worth setting one this week.',
    openActions > 0
      ? `You have ${openActions} open action item${openActions === 1 ? '' : 's'} in the workspace.`
      : 'Your action items are all clear.',
    next
      ? `Next session: ${next.title}, ${new Date(next.startsAt).toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}.`
      : 'No session is scheduled — booking one would keep your cadence score up.',
  ];

  return {
    text: lines.join(' '),
    suggestions: ['How is my health score calculated?', 'What should I prepare for my next session?', 'Show funding matches'],
  };
}

function mentorBriefing(me: Person): CoachReply {
  const pairs = getMentorshipsForMentor(me.id);
  const scored = pairs.map((p) => ({ pair: p, health: computeHealth(p) }));
  const weakest = [...scored].sort((a, b) => a.health.score - b.health.score)[0];
  const pending = getPendingGoalsForMentor(me.id);

  const lines = [
    `You have ${pairs.length} active mentee${pairs.length === 1 ? '' : 's'} with an average mentorship health of ${pct(
      scored.reduce((s, r) => s + r.health.score, 0) / Math.max(scored.length, 1),
    )}.`,
    pending.length
      ? `${pending.length} goal${pending.length === 1 ? '' : 's'} awaiting your review — the oldest is "${pending[pending.length - 1]!.title}".`
      : 'No goals are waiting on your approval.',
  ];

  if (weakest) {
    const mentee = getPerson(weakest.pair.menteeId);
    const factor = weakestFactor(weakest.health);
    lines.push(
      `${mentee?.name ?? 'One pairing'} is your lowest at ${weakest.health.score}%. The weakest driver is ${factor?.label.toLowerCase()} — ${factor?.detail.toLowerCase()}.`,
    );
  }

  return {
    text: lines.join(' '),
    suggestions: ['Who needs intervention?', 'Draft an agenda for my next session', 'How is impact score calculated?'],
  };
}

function coordinatorBriefing(user: Person): CoachReply {
  const scope = scopeFor(user, 'coordinator');
  const snapshot = programmeSnapshot(scope);
  const atRisk = getAtRiskMentorships(scope).slice(0, 3);
  const lines = [
    `Across ${snapshot.activePairs} active pairs, ${snapshot.atRisk} are below the 43% intervention threshold and ${snapshot.healthy} are healthy. Average health is ${snapshot.averageHealth}%.`,
  ];
  if (atRisk.length) {
    const worst = atRisk[0]!;
    const mentee = getPerson(worst.mentorship.menteeId);
    const mentor = getPerson(worst.mentorship.mentorId);
    lines.push(
      `The most urgent pairing is ${mentor?.name} & ${mentee?.name} at ${worst.health.score}% — ${riskSummary(worst.mentorship, worst.health).toLowerCase()}.`,
    );
  }
  const thinnest = shortestSpecialty();
  if (thinnest) {
    lines.push(
      `${thinnest.label} is the thinnest specialty in the mentor pool at ${thinnest.value}% of supply.`,
    );
  }

  return {
    text: lines.join(' '),
    suggestions: ['Who should I intervene with first?', 'Where is the specialty gap?', 'Export a programme report'],
  };
}

function institutionBriefing(me: Person): CoachReply {
  const institution =
    getInstitutions().find((i) => i.id === me.institutionId) ?? getInstitutions()[0];
  if (!institution) {
    return {
      text: 'No institution is on record yet, so there are no cohort outcomes to report.',
      suggestions: ['Show programme health'],
    };
  }

  const m = institution.metrics;
  const delta = m.programCompletion - m.programCompletionPrev;
  return {
    text:
      `Programme completion at ${institution.shortName} is ${m.programCompletion}%, ` +
      `${delta >= 0 ? 'up' : 'down'} ${Math.abs(delta).toFixed(1)} points on the last cohort, ` +
      `and residency match rate holds at ${m.residencyMatchRate}%. ` +
      `First-choice placement sits at ${m.firstChoicePlacement}%. ` +
      `Research output stands at ${m.publicationsYtd.toLocaleString()} publications year to date ` +
      `across ${m.activeMentors} mentors and ${m.activeMentees} mentees.`,
    suggestions: ['How do we compare to peers?', 'Show programme health', 'Export cohort report'],
  };
}

function adminBriefing(): CoachReply {
  const snapshot = programmeSnapshot(ALL_PROGRAMMES);
  const stats = platformStats();
  const growth =
    stats.mauGrowth === null
      ? ''
      : ` Monthly actives are ${stats.mauGrowth >= 0 ? 'up' : 'down'} ${Math.abs(stats.mauGrowth)}% on the previous 30 days.`;

  return {
    text:
      `There are ${stats.mentors.toLocaleString()} mentors and ${stats.mentees.toLocaleString()} mentees ` +
      `across ${stats.activeInstitutions} institutions, with ${snapshot.atRisk} pairings flagged for intervention. ` +
      `${stats.mau.toLocaleString()} people were active in the last 30 days.${growth}`,
    suggestions: ['Show me system risks', 'Where is the specialty gap?', 'Who needs intervention?'],
  };
}

export function briefingFor(user: Person, role: Role): CoachReply {
  switch (role) {
    case 'mentee':
      return menteeBriefing(user);
    case 'mentor':
      return mentorBriefing(user);
    case 'coordinator':
      return coordinatorBriefing(user);
    case 'institution':
      return institutionBriefing(user);
    case 'admin':
      return adminBriefing();
  }
}

/* -------------------------------------------------------------------------- */
/* Question answering                                                          */
/* -------------------------------------------------------------------------- */

/**
 * One answerable intent.
 *
 * `patterns` are scored rather than tried in order. The previous version took
 * the first regex that matched anywhere in the question, which made the rule
 * list order-sensitive in ways nobody could see: `/short/` claimed "what
 * should I do", `/down/` claimed "download my CV", and the perfectly ordinary
 * question "how is my mentorship doing?" matched nothing at all and fell
 * through to "I don't have a specific answer for that yet".
 *
 * Scoring by number of distinct pattern hits, with word boundaries, means the
 * best-fitting intent wins regardless of where it sits in the list.
 */
interface Rule {
  id: string;
  patterns: RegExp[];
  /** Restricts an intent to the roles it makes sense for. */
  roles?: Role[];
  reply: (user: Person, role: Role) => CoachReply;
}
const RULES: Rule[] = [
  {
    id: 'health-explainer',
    patterns: [
      /\bhealth score\b/i,
      /\b(how|what).{0,20}\b(score|health)\b.{0,20}\b(work|calculat|derive|mean|made up)/i,
      /\bcalculated\b/i,
      /\bscoring\b/i,
    ],
    reply: () => ({
      text: 'Mentorship health blends five signals: meeting cadence (30%), goal completion (25%), message engagement (20%), recency of activity (15%) and reliability — missed meetings and flags (10%). Anything below 43% enters the coordinator intervention queue; above 80% is healthy.',
      suggestions: ['What is dragging my score down?', 'How do I improve cadence?'],
    }),
  },
  {
    id: 'weakest-factor',
    patterns: [
      /\bdragging\b/i,
      /\bweakest\b/i,
      /\b(lower|hurting|pulling)\b.{0,15}\b(score|health)\b/i,
      /\bimprove\b.{0,15}\b(score|health)\b/i,
      /\bwhy\b.{0,20}\b(low|down|falling|dropped)\b/i,
    ],
    reply: (user, role) => {
      const pairs =
        role === 'mentor' ? getMentorshipsForMentor(user.id) : getMentorshipsForMentee(user.id);
      const pair = pairs[0];
      if (!pair) {
        return { text: 'There is no active pairing to analyse yet.', suggestions: ['Find me a mentor'] };
      }
      const health = computeHealth(pair);
      const factor = weakestFactor(health);
      return {
        text: `At ${health.score}%, the weakest driver is ${factor?.label.toLowerCase()} (${factor?.delta}/100) — ${factor?.detail}. Addressing that single factor moves the overall score more than anything else.`,
        suggestions: ['Schedule a session', 'How is my health score calculated?'],
      };
    },
  },
  {
    id: 'at-risk',
    roles: ['coordinator', 'institution', 'admin'],
    patterns: [
      /\bintervene\b/i,
      /\bintervention\b/i,
      /\bat[- ]risk\b/i,
      /\burgent\b/i,
      /\b(who|which).{0,25}\b(need|attention|first|struggling|failing)\b/i,
      /\bstruggling\b/i,
    ],
    reply: (user, role) => {
      const rows = getAtRiskMentorships(scopeFor(user, role)).slice(0, 3);
      if (!rows.length) {
        return { text: 'No pairings are currently below the intervention threshold.', suggestions: ['Show programme health'] };
      }
      const list = rows
        .map((r) => {
          const mentee = getPerson(r.mentorship.menteeId);
          const mentor = getPerson(r.mentorship.mentorId);
          return `${mentor ? lastName(mentor.name) : '—'} & ${mentee ? lastName(mentee.name) : '—'} at ${r.health.score}% (${riskSummary(r.mentorship, r.health).toLowerCase()})`;
        })
        .join('; ');
      return {
        text: `Prioritise these three: ${list}. Start with the lowest — a single re-engagement session resets the recency component immediately.`,
        suggestions: ['Why is neurology short?', 'Export a programme report'],
      };
    },
  },
  {
    id: 'matching',
    patterns: [
      /\bmatching\b/i,
      /\bmatched?\b/i,
      /\bfind me\b.{0,20}\bmentor\b/i,
      /\b(new|another|a)\s+mentor\b/i,
      /\bpair(ing|ed)?\b.{0,20}\b(work|algorithm|how)\b/i,
      /\bhow\b.{0,20}\bmentors?\b.{0,20}\b(chosen|picked|selected|recommend)/i,
    ],
    reply: () => ({
      text: 'The matching engine ranks mentors on specialty alignment (30%), shared interests (25%), remaining capacity (20%), shared languages (15%) and time zone compatibility (10%). Open the Matching Engine to see the ranked shortlist with the reasoning behind each score.',
      suggestions: ['Open matching engine', 'Why is neurology short?'],
    }),
  },
  {
    id: 'specialty-supply',
    roles: ['coordinator', 'institution', 'admin'],
    patterns: [
      /\bspecialty gap\b/i,
      /\bshortage\b/i,
      /\bunder[- ]?supplied\b/i,
      /\bsupply\b/i,
      /\bthinnest\b/i,
      /\b(which|what)\b.{0,25}\bspecialt/i,
      /\brecruit/i,
    ],
    reply: () => {
      const rows = specialtyDistribution();
      const short = rows.filter((r) => r.highNeed);
      if (!short.length) {
        return {
          text: rows.length
            ? `No specialty is currently under-supplied: mentor supply meets or exceeds mentee demand in all of ${rows.map((r) => r.label).join(', ')}.`
            : 'There are no mentors on the platform yet, so there is no supply to analyse.',
          suggestions: ['Who should I intervene with first?', 'Start a recruitment campaign'],
        };
      }
      const list = short.map((r) => `${r.label} (${r.value}% of supply)`).join(', ');
      return {
        text: `Mentee demand outruns mentor supply in ${list}. Recruiting attendings in those specialties is the highest-leverage fix; re-weighting existing mentors toward spare capacity is the fastest.`,
        suggestions: ['Who should I intervene with first?', 'Start a recruitment campaign'],
      };
    },
  },
  {
    id: 'funding',
    patterns: [/\bgrants?\b/i, /\bfunding\b/i, /\bfunded\b/i, /\bawards?\b/i, /\bfellowships?\b.{0,15}\bfund/i],
    reply: () => {
      const top = getGrants().sort((a, b) => b.matchScore - a.matchScore)[0];
      return {
        text: top
          ? `Your strongest funding match is the ${top.title} (${top.amountLabel}) at ${top.matchScore}% fit — ${top.dueLabel.toLowerCase()}. ${top.description}`
          : 'No funding matches are available right now.',
        suggestions: ['Show all funding matches', 'What conferences should I attend?'],
      };
    },
  },
  {
    id: 'session-prep',
    patterns: [
      /\bagenda\b/i,
      /\bprepare\b/i,
      /\bnext session\b/i,
      /\bnext meeting\b/i,
      /\bwhat.{0,20}\b(bring|cover|discuss)\b/i,
      /\baction items?\b/i,
    ],
    reply: (user, role) => {
      const pairs =
        role === 'mentor' ? getMentorshipsForMentor(user.id) : getMentorshipsForMentee(user.id);
      const pair = pairs[0];
      const ws = pair ? getWorkspace(pair.id) : undefined;
      const open = ws?.agenda.filter((a) => !a.done) ?? [];
      const actions = ws?.actionItems.filter((a) => !a.done) ?? [];
      if (!open.length && !actions.length) {
        return {
          text: 'Your agenda and action items are both clear. A good use of the next session is to set the following milestone rather than review the last one.',
          suggestions: ['What should I focus on?'],
        };
      }
      return {
        text: `Carry these into the next session: ${open.map((a) => a.text).join('; ') || 'no open agenda items'}. Outstanding actions: ${actions.map((a) => a.text).join('; ') || 'none'}.`,
        suggestions: ['Open the workspace', 'What is dragging my score down?'],
      };
    },
  },
  {
    id: 'impact-score',
    patterns: [/\bimpact score\b/i, /\bimpact\b.{0,20}\b(measure|calculat|mean)/i],
    reply: () => ({
      text: 'Mentor impact aggregates mentee outcome trajectories, session reliability, goal approval turnaround and research co-authorship. It is a relative measure — 98 places a mentor in roughly the top 5% of the platform.',
      suggestions: ['Who needs intervention?'],
    }),
  },
  {
    id: 'focus',
    patterns: [
      /\bfocus\b/i,
      /\badvice\b/i,
      /\bwhat should i\b/i,
      /\bpriorit/i,
      /\bwhat.{0,15}\bnext\b/i,
    ],
    reply: (user, role) => {
      const brief = briefingFor(user, role);
      return {
        text: `Here is where I would put your attention. ${brief.text}`,
        suggestions: brief.suggestions,
      };
    },
  },
  {
    id: 'conferences',
    patterns: [/\bconferences?\b/i, /\bpresent(ing|ation)?\b/i, /\babstracts?\b/i, /\bsymposi/i],
    reply: () => {
      const conferences = getConferences();
      if (!conferences.length) {
        return {
          text: 'No conferences are on your calendar right now.',
          suggestions: ['Show funding matches', 'What should I prepare for my next session?'],
        };
      }
      const describe = (c: (typeof conferences)[number]) =>
        `${c.name} (${c.dateLabel}, ${c.location}) — ${c.status.replace('-', ' ')}`;
      return {
        text: `On your calendar: ${conferences.map(describe).join('; ')}.`,
        suggestions: ['Show funding matches', 'What should I prepare for my next session?'],
      };
    },
  },
  {
    // The single most obvious thing anyone asks, and the one the coach used to
    // have no answer for.
    id: 'mentorship-status',
    roles: ['mentee', 'mentor'],
    patterns: [
      /\bhow\b.{0,25}\b(mentorship|pairing|relationship|things|it)\b.{0,15}\b(doing|going|progress)/i,
      /\bhow\b.{0,15}\b(am|are)\b.{0,10}\b(i|we)\b.{0,15}\bdoing\b/i,
      /\bstatus\b/i,
      /\bmy (mentorship|pairing|progress)\b/i,
      /\bon track\b/i,
    ],
    reply: (user, role) => {
      const pair = (
        role === 'mentor' ? getMentorshipsForMentor(user.id) : getMentorshipsForMentee(user.id)
      )[0];
      if (!pair) {
        return {
          text: 'You have no active mentorship yet, so there is nothing to report on. The matching engine can propose a mentor aligned with your specialty whenever you are ready.',
          suggestions: ['Find me a mentor', 'What should I focus on?'],
        };
      }

      const health = computeHealth(pair);
      const counterpart = getPerson(role === 'mentor' ? pair.menteeId : pair.mentorId);
      const weakest = weakestFactor(health);
      const next = getUpcomingMeetings([pair.id], 1)[0];

      return {
        text: [
          `Your mentorship with ${counterpart?.name ?? 'your counterpart'} is at ${health.score}% — ${health.label.toLowerCase()}.`,
          `You have completed ${pair.sessionsCompleted} of ${pair.sessionsPlanned} planned sessions and ${pair.goalsCompleted} of ${pair.goalsTotal} goals.`,
          weakest
            ? // `detail` is a fragment and is not always punctuated, so close it.
              `The signal with the most room is ${weakest.label.toLowerCase()} — ${weakest.detail.replace(/\.?$/, '.')}`
            : 'Every health signal is in good shape.',
          next
            ? `Next session: ${next.title}, ${formatWhen(next.startsAt)}.`
            : 'Nothing is scheduled — booking the next session is the fastest way to lift the score.',
        ].join(' '),
        suggestions: [
          'What is dragging my score down?',
          'What should I prepare for my next session?',
          'How is my health score calculated?',
        ],
      };
    },
  },
  {
    id: 'sessions',
    roles: ['mentee', 'mentor'],
    patterns: [
      /\bsessions?\b/i,
      /\bcadence\b/i,
      /\bhow often\b/i,
      /\bmeet(ing)?\b.{0,15}\b(often|frequency|schedule)\b/i,
      /\bwhen\b.{0,20}\bnext\b/i,
    ],
    reply: (user, role) => {
      const pair = (
        role === 'mentor' ? getMentorshipsForMentor(user.id) : getMentorshipsForMentee(user.id)
      )[0];
      if (!pair) {
        return {
          text: 'You have no active pairing, so no sessions are scheduled yet.',
          suggestions: ['Find me a mentor'],
        };
      }
      const next = getUpcomingMeetings([pair.id], 3);
      const remaining = Math.max(0, pair.sessionsPlanned - pair.sessionsCompleted);
      return {
        text: [
          `${pair.sessionsCompleted} of ${pair.sessionsPlanned} sessions are booked against the plan, leaving ${remaining}.`,
          next.length
            ? `Coming up: ${next.map((m) => `${m.title} (${formatWhen(m.startsAt)})`).join('; ')}.`
            : 'Nothing is on the calendar — meeting cadence is 30% of the health score, so this is the highest-value thing to fix.',
        ].join(' '),
        suggestions: ['What should I prepare for my next session?', 'What is dragging my score down?'],
      };
    },
  },
  {
    id: 'goals',
    roles: ['mentee', 'mentor'],
    patterns: [/\bgoals?\b/i, /\bobjectives?\b/i, /\bapprovals?\b/i, /\bpending\b/i],
    reply: (user, role) => {
      if (role === 'mentor') {
        const pending = getPendingGoalsForMentor(user.id);
        return {
          text: pending.length
            ? `${pending.length} goal${pending.length === 1 ? '' : 's'} are waiting on your review: ${pending.map((g) => g.title).join('; ')}. Goal completion is 25% of each pairing's health score, so turnaround here moves the number directly.`
            : 'No goals are waiting on your review — your queue is clear.',
          suggestions: ['Who needs my attention?', 'What should I focus on?'],
        };
      }
      const pair = getMentorshipsForMentee(user.id)[0];
      if (!pair) {
        return { text: 'No goals are tracked yet — those open up once you are paired.', suggestions: ['Find me a mentor'] };
      }
      return {
        text: `You have completed ${pair.goalsCompleted} of ${pair.goalsTotal} goals. Goal completion carries 25% of your health score — the largest single component after meeting cadence.`,
        suggestions: ['What should I focus on?', 'How is my health score calculated?'],
      };
    },
  },
  {
    id: 'roadmap',
    roles: ['mentee', 'mentor'],
    patterns: [/\bmilestones?\b/i, /\broadmap\b/i, /\bcareer\b.{0,15}\b(path|plan|progress)\b/i, /\bcertification\b/i],
    reply: (user) => {
      const milestones = getMilestones(user.id);
      const current = milestones.find((m) => m.status === 'current');
      const done = milestones.filter((m) => m.status === 'completed').length;
      if (!milestones.length) {
        return {
          text: 'Your career roadmap has no milestones on it yet. Adding one gives the coach something concrete to track against.',
          suggestions: ['What should I focus on?'],
        };
      }
      return {
        text: current
          ? `You have completed ${done} of ${milestones.length} milestones. Current: "${current.title}" at ${current.progress}%, ${current.dueLabel.toLowerCase()}.`
          : `You have completed ${done} of ${milestones.length} milestones and none is currently in progress — worth starting the next one.`,
        suggestions: ['What should I focus on?', 'Show funding matches'],
      };
    },
  },
  {
    id: 'programme-health',
    roles: ['coordinator', 'institution', 'admin'],
    patterns: [
      /\bprogramme\b/i,
      /\bprogram\b/i,
      /\boverall\b/i,
      /\bplatform\b/i,
      /\bhow\b.{0,20}\b(things|we|it)\b.{0,10}\b(doing|going)\b/i,
      /\bsummary\b/i,
    ],
    reply: (user, role) => {
      const snapshot = programmeSnapshot(scopeFor(user, role));
      return {
        text: `${snapshot.activePairs} active pairings: ${snapshot.healthy} healthy, ${snapshot.atRisk} at risk, averaging ${snapshot.averageHealth}%. ${snapshot.mentors} mentors are supporting ${snapshot.mentees} mentees.`,
        suggestions: ['Who should I intervene with first?', 'Which specialty is short?'],
      };
    },
  },
  {
    id: 'capabilities',
    patterns: [
      /\bwhat can you\b/i,
      /\bhelp\b/i,
      /\bwho are you\b/i,
      /\bwhat do you (do|know)\b/i,
      /\bcommands?\b/i,
    ],
    reply: (user, role) => ({
      text: capabilityBlurb(role),
      suggestions: openingSuggestions(role),
    }),
  },
];

/** "Thursday 10:00" — the phrasing the briefings already use. */
function formatWhen(iso: string): string {
  const date = new Date(iso);
  return `${date.toLocaleDateString('en-GB', { weekday: 'long' })} ${date
    .toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

function capabilityBlurb(role: Role): string {
  const common =
    'I read the same live data the screens do, so anything I tell you matches what you can see.';
  if (role === 'coordinator' || role === 'admin') {
    return `${common} Ask me which pairings need intervention, how the programme is tracking overall, which specialties are under-supplied, or how the health score is calculated.`;
  }
  if (role === 'institution') {
    return `${common} Ask me how the programme is tracking, which specialties are under-supplied, or how mentorship health is scored.`;
  }
  if (role === 'mentor') {
    return `${common} Ask me how your mentorships are doing, which goals are waiting on your review, what to prepare for the next session, or how the health score works.`;
  }
  return `${common} Ask me how your mentorship is doing, what is dragging your score down, what to prepare for your next session, or what funding matches your work.`;
}

/** The starter chips shown before the user has asked anything. */
function openingSuggestions(role: Role): string[] {
  if (role === 'coordinator' || role === 'admin') {
    return ['Who should I intervene with first?', 'How is the programme tracking?', 'Which specialty is short?'];
  }
  if (role === 'institution') {
    return ['How is the programme tracking?', 'Which specialty is short?'];
  }
  if (role === 'mentor') {
    return ['Which goals need my review?', 'How are my mentorships doing?', 'What should I prepare?'];
  }
  return ['How is my mentorship doing?', 'What is dragging my score down?', 'Show funding matches'];
}

/**
 * Picks the best-fitting intent rather than the first one that matches.
 *
 * Score is the number of distinct patterns a rule hits, so a question that
 * lands two signals for one intent and one for another resolves to the former
 * no matter how the list is ordered. Ties keep list order, which puts the more
 * specific intents first.
 */
function bestRule(question: string, role: Role): Rule | null {
  let best: { rule: Rule; score: number } | null = null;

  for (const rule of RULES) {
    if (rule.roles && !rule.roles.includes(role)) continue;

    const score = rule.patterns.reduce((n, p) => (p.test(question) ? n + 1 : n), 0);
    if (score > 0 && (!best || score > best.score)) best = { rule, score };
  }

  return best?.rule ?? null;
}

export function answer(question: string, user: Person, role: Role): CoachReply {
  const trimmed = question.trim();
  if (!trimmed) return briefingFor(user, role);

  // Scope boundary first, before any answering logic. The coach helps people
  // find mentors, courses and resources; it does not diagnose, triage, read
  // results or dose medication. See `ai-safety.ts` for why this is a hard
  // guarantee here rather than a hopeful instruction.
  const blocked = safetyCheck(trimmed);
  if (blocked) return { text: blocked.text, suggestions: blocked.suggestions };

  const rule = bestRule(trimmed, role);
  if (rule) return rule.reply(user, role);

  // An honest miss, but a useful one: say what the coach *can* answer instead
  // of restating the briefing and leaving the user to guess.
  return {
    text: `I can't answer that one from the platform data. ${capabilityBlurb(role)}`,
    suggestions: openingSuggestions(role),
  };
}

export function nudgeFor(user: Person, role: Role): string {
  if (role === 'mentor') {
    const pending = getPendingGoalsForMentor(user.id);
    const pairs = getMentorshipsForMentor(user.id);
    const atRisk = pairs.filter(p => computeHealth(p).score < 43);
    
    if (atRisk.length > 0) {
      return `⚠️ Reminder: ${atRisk.length} of your mentees are experiencing low engagement. Reach out to schedule a Google Meet session!`;
    }
    if (pending.length) {
      return `Motivation: You are shaping the future of medicine! You have ${pending.length} goal${pending.length === 1 ? '' : 's'} waiting on your review.`;
    }
  }
  if (role === 'coordinator' || role === 'admin') {
    const count = getAtRiskMentorships(scopeFor(user, role)).length;
    if (count) return `Action required: ${count} mentorship pairs are below the intervention threshold due to underattendance. Please remind participants of their roles.`;
  }
  if (role === 'mentee') {
    const pair = getMentorshipsForMentee(user.id)[0];
    if (pair) {
      const health = computeHealth(pair);
      if (health.score < 50) {
        return `⚠️ Reminder: It's been a while since you connected with your mentor. A quick check-in goes a long way! Stay motivated on your career roadmap.`;
      }
      const ws = getWorkspace(pair.id);
      const due = ws?.actionItems.find((a) => !a.done);
      if (due) return `Motivation: Every step brings you closer to your goals. Action item outstanding: ${due.text}.`;
    }
  }
  
  const total = getMentorships(scopeFor(user, role)).filter((m) => m.status === 'active').length;
  return `Tracking ${total} active mentorships. I'm here to help track your career roadmap and keep you motivated!`;
}
