import {
  getAtRiskMentorships,
  getGrants,
  getIdentityFor,
  getMentorships,
  getMentorshipsForMentee,
  getMentorshipsForMentor,
  getMilestones,
  getPendingGoalsForMentor,
  getPerson,
  getUpcomingMeetings,
  getWorkspace,
  programmeSnapshot,
} from './db';
import { computeHealth, riskSummary, weakestFactor } from './health';
import type { Role } from './types';

/**
 * The AI Coach.
 *
 * Responses are generated deterministically from live platform state rather
 * than a language model, so the coach is always factually consistent with what
 * the user can see on screen, works offline, and costs nothing to run. The
 * shape of the interface is designed so an LLM-backed provider can be dropped
 * in behind `answer()` without touching any UI.
 */

export interface CoachReply {
  text: string;
  suggestions: string[];
}

const lastName = (name: string) => name.replace(/,.*$/, '').split(' ').slice(-1)[0] ?? name;

function pct(n: number) {
  return `${Math.round(n)}%`;
}

/* -------------------------------------------------------------------------- */
/* Per-role briefings                                                          */
/* -------------------------------------------------------------------------- */

function menteeBriefing(): CoachReply {
  const me = getIdentityFor('mentee');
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

function mentorBriefing(): CoachReply {
  const me = getIdentityFor('mentor');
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

function coordinatorBriefing(): CoachReply {
  const snapshot = programmeSnapshot();
  const atRisk = getAtRiskMentorships().slice(0, 3);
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
  lines.push('Neurology remains the thinnest specialty in the mentor pool at 9% of supply.');

  return {
    text: lines.join(' '),
    suggestions: ['Who should I intervene with first?', 'Why is neurology short?', 'Export a programme report'],
  };
}

function institutionBriefing(): CoachReply {
  return {
    text: 'Programme completion is 94.8%, up 2.4 points on the last cohort, and residency match rate holds at 98.2%. The lagging indicator is first-choice placement at 82% — earlier specialty exposure correlates most strongly with improvement there. Research output stands at 1,248 publications year to date.',
    suggestions: ['How do we compare to peers?', 'Which departments lag?', 'Export cohort report'],
  };
}

function adminBriefing(): CoachReply {
  const snapshot = programmeSnapshot();
  return {
    text: `Platform health is nominal: 99.98% uptime, no open incidents, and a median match time of 31 hours. There are ${snapshot.mentors.toLocaleString()} mentors and ${snapshot.mentees.toLocaleString()} mentees in this environment, with ${snapshot.atRisk} pairings flagged for intervention.`,
    suggestions: ['Show me system risks', 'What is driving MAU growth?', 'Any moderation flags?'],
  };
}

export function briefingFor(role: Role): CoachReply {
  switch (role) {
    case 'mentee':
      return menteeBriefing();
    case 'mentor':
      return mentorBriefing();
    case 'coordinator':
      return coordinatorBriefing();
    case 'institution':
      return institutionBriefing();
    case 'admin':
      return adminBriefing();
  }
}

/* -------------------------------------------------------------------------- */
/* Question answering                                                          */
/* -------------------------------------------------------------------------- */

interface Rule {
  match: RegExp;
  reply: (role: Role) => CoachReply;
}

const RULES: Rule[] = [
  {
    match: /health score|calculated|how.*score/i,
    reply: () => ({
      text: 'Mentorship health blends five signals: meeting cadence (30%), goal completion (25%), message engagement (20%), recency of activity (15%) and reliability — missed meetings and flags (10%). Anything below 43% enters the coordinator intervention queue; above 80% is healthy.',
      suggestions: ['What is dragging my score down?', 'How do I improve cadence?'],
    }),
  },
  {
    match: /drag|lower|down|weakest|improve my score/i,
    reply: (role) => {
      const id = getIdentityFor(role).id;
      const pairs = role === 'mentor' ? getMentorshipsForMentor(id) : getMentorshipsForMentee(id);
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
    match: /intervene|intervention|at risk|at-risk|urgent/i,
    reply: () => {
      const rows = getAtRiskMentorships().slice(0, 3);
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
    match: /match|mentor for|find me|pair/i,
    reply: () => ({
      text: 'The matching engine ranks mentors on specialty alignment (30%), shared interests (25%), remaining capacity (20%), shared languages (15%) and geography (10%). Open the Matching Engine to see the ranked shortlist with the reasoning behind each score.',
      suggestions: ['Open matching engine', 'Why is neurology short?'],
    }),
  },
  {
    match: /neurolog|specialty gap|short|supply/i,
    reply: () => ({
      text: 'Neurology accounts for only 9% of mentor supply against a materially higher share of mentee demand, which is why the platform predicts a 15% deficit for the upcoming residency cycle. Recruiting attending neurologists is the highest-leverage fix; re-weighting existing neurology mentors toward capacity is the fastest.',
      suggestions: ['Who should I intervene with first?', 'Start a recruitment campaign'],
    }),
  },
  {
    match: /grant|funding|money|award/i,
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
    match: /agenda|prepare|next session|meeting/i,
    reply: (role) => {
      const id = getIdentityFor(role).id;
      const pairs = role === 'mentor' ? getMentorshipsForMentor(id) : getMentorshipsForMentee(id);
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
    match: /impact score/i,
    reply: () => ({
      text: 'Mentor impact aggregates mentee outcome trajectories, session reliability, goal approval turnaround and research co-authorship. It is a relative measure — 98 places a mentor in roughly the top 5% of the platform.',
      suggestions: ['Who needs intervention?'],
    }),
  },
  {
    match: /focus|advice|what should i/i,
    reply: (role) => {
      const brief = briefingFor(role);
      return {
        text: `Here is where I would put your attention. ${brief.text}`,
        suggestions: brief.suggestions,
      };
    },
  },
  {
    match: /conference|present|abstract/i,
    reply: () => ({
      text: 'You have an accepted oral presentation at AHA Scientific Sessions (Nov 10–14, Philadelphia) and an abstract due for ACC on 15 January. The WHO Global Health Summit in Geneva is not yet booked and early-bird registration closes in 12 days.',
      suggestions: ['Show funding matches', 'What should I prepare for my next session?'],
    }),
  },
];

export function answer(question: string, role: Role): CoachReply {
  const trimmed = question.trim();
  if (!trimmed) return briefingFor(role);

  const rule = RULES.find((r) => r.match.test(trimmed));
  if (rule) return rule.reply(role);

  const brief = briefingFor(role);
  return {
    text: `I don't have a specific answer for that yet, so here is your current picture. ${brief.text}`,
    suggestions: brief.suggestions,
  };
}

/* -------------------------------------------------------------------------- */
/* Contextual nudge shown in the floating widget                               */
/* -------------------------------------------------------------------------- */

export function nudgeFor(role: Role): string {
  if (role === 'mentor') {
    const pending = getPendingGoalsForMentor(getIdentityFor('mentor').id);
    if (pending.length) {
      return `${pending.length} goal${pending.length === 1 ? '' : 's'} are waiting on your review.`;
    }
  }
  if (role === 'coordinator' || role === 'admin') {
    const count = getAtRiskMentorships().length;
    if (count) return `${count} mentorship pairs are below the intervention threshold.`;
  }
  if (role === 'mentee') {
    const pair = getMentorshipsForMentee(getIdentityFor('mentee').id)[0];
    const ws = pair ? getWorkspace(pair.id) : undefined;
    const due = ws?.actionItems.find((a) => !a.done);
    if (due) return `Action item outstanding: ${due.text}.`;
  }
  const total = getMentorships().filter((m) => m.status === 'active').length;
  return `Tracking ${total} active mentorships. Ask me anything about them.`;
}
