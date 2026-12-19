import { FAQS } from '@/content/faq';
import { TIMELINE } from '@/content/about';
import { PARTNERS } from '@/content/partnerships';
import { MATCH_FACTORS, MENTOR_POINTS, MENTOR_REQUIREMENTS, MODULES, SYP_POINTS } from '@/content/programs';
import { GROUPS } from '@/content/team';
import { safetyCheck } from '@/lib/ai-safety';
import { listPosts } from '@/lib/posts';
import { COHORT, SITE, cohortStage, longDate } from '@/lib/site';

/**
 * The site assistant's own answer engine: no model, no API key, no cost.
 *
 * Answers questions about the programme by matching them against topics
 * built from the same content modules the pages render — so, like the model
 * path, it can only say what the site says. It answers when no
 * ANTHROPIC_API_KEY is configured, and stands in whenever a model call fails,
 * so the assistant is never a dead end.
 *
 * Deliberately simple: each topic lists the words and phrases that signal it,
 * with weights, and the best-scoring topic above a threshold answers. Two
 * strong topics in one question ("when can I apply and how long is it?") are
 * both answered. A short follow-up ("and for SYPs?") borrows the previous
 * question's words. Anything below the threshold gets an honest "the site
 * doesn't cover that" with a way to reach the team, never a guess.
 */

export type LocalAnswer = { text: string; suggestions: string[]; topic: string | null };
type Turn = { role: 'user' | 'assistant'; content: string };

type Topic = {
  id: string;
  /** [phrase, weight]. Phrases match whole words; a trailing "s" is optional. */
  cues: [string, number][];
  answer: (today: Date) => string | Promise<string>;
  /** Questions worth asking next. Each must itself be answerable here. */
  follow: string[];
};

const ASK = {
  apply: 'When can I apply?',
  mentor: 'Who can be a mentor?',
  syp: 'What do SYPs get from the programme?',
  time: 'How much time does it take?',
  dates: 'What happens during the five months?',
  match: 'How are mentors and SYPs matched?',
  team: 'Who runs the programme?',
  partners: 'Who are your partners?',
  contact: 'How do I contact the team?',
  wmw: 'What is Women Mentoring Women?',
  about: 'How did the programme start?',
};

const bullets = (items: string[]) => items.map((i) => `- ${i}`).join('\n');
const sentenceList = (items: string[]) =>
  items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

/** Cues for the FAQs that get an answer of their own, keyed by question. */
const FAQ_CUES: Record<string, [string, number][]> = {
  'What does GHMe stand for?': [['stand for', 5], ['ghme', 2], ['acronym', 4], ['mean', 1.5]],
  'How can I join the team?': [
    ['join the team', 7], ['volunteer', 3], ['work with you', 5], ['vacanc', 5], ['job', 4], ['role', 2],
  ],
  'How is the programme evaluated?': [['evaluat', 5], ['measure', 3], ['impact', 3], ['feedback', 3], ['survey', 3]],
  "I applied before and wasn't accepted — can I apply again?": [
    ['again', 3], ['apply again', 6], ['reapply', 6], ['re apply', 6], ['rejected', 5], ['not accepted', 6],
    ['wasnt accepted', 6], ['didnt get in', 6], ['unsuccessful', 5], ['second time', 4],
  ],
};

const TOPICS: Topic[] = [
  {
    id: 'apply',
    cues: [
      ['apply', 3], ['application', 3], ['deadline', 3], ['call for application', 4], ['register', 3],
      ['sign up', 3], ['signup', 3], ['join', 1.5], ['enrol', 2], ['enroll', 2], ['intake', 2],
      ['when', 0.5], ['open', 1], ['next cohort', 3], ['selected', 2], ['selection', 2], ['take part', 3],
      ['participate', 3], ['get involved', 3],
    ],
    answer: (today) => {
      // Where the year is right now, then how applying works — so the answer
      // stays true on any date, without repeating itself.
      const stage = cohortStage(today);
      return (
        `${stage.headline}. ${stage.detail} Both mentors and SYPs apply through the call for applications — ` +
        "there's no sign-up form on this site. There are four forms — mentor and SYP, for the general programme and for " +
        'Women Mentoring Women — all linked on /contact. The team emails the people selected a link to set up their account.'
      );
    },
    follow: [ASK.mentor, ASK.syp, ASK.match],
  },
  {
    id: 'mentor',
    cues: [
      ['mentor', 1], ['become a mentor', 5], ['be a mentor', 5], ['qualify', 3], ['eligible', 3],
      ['eligibility', 3], ['requirement', 3], ['criteria', 3], ['experience', 2], ['who can', 1.5],
    ],
    answer: () =>
      `Mentors need:\n${bullets(MENTOR_REQUIREMENTS)}\n\nAs a mentor you would:\n${bullets(MENTOR_POINTS)}\n\nMore on /programs.`,
    follow: [ASK.apply, ASK.time, ASK.match],
  },
  {
    id: 'syp',
    cues: [
      ['syp', 3], ['mentee', 3], ['student', 2], ['young professional', 3], ['benefit', 2],
      ['get out of', 2], ['what do i get', 3], ['why join', 3],
    ],
    answer: () =>
      'An SYP is a student or young professional in global health — our word for a mentee. As an SYP you get:\n' +
      `${bullets(SYP_POINTS)}\n\nMore on /programs.`,
    follow: [ASK.apply, ASK.match, ASK.dates],
  },
  {
    id: 'time',
    cues: [
      ['how much time', 5], ['time', 2], ['hour', 3], ['commitment', 3], ['commit', 3], ['how long', 3],
      ['duration', 3], ['week', 1], ['per month', 2], ['busy', 1], ['workload', 3],
    ],
    answer: () =>
      'Mentors give roughly eight hours a month over the five-month cycle. ' +
      `The ${COHORT.label} cohort runs from ${longDate(COHORT.starts)} to ${longDate(COHORT.ends)}, with one learning module a month. ` +
      `The site doesn't give a separate figure for SYPs — the team can tell you more at ${SITE.contactEmail}.`,
    follow: [ASK.dates, ASK.mentor, ASK.apply],
  },
  {
    id: 'dates',
    cues: [
      ['start', 3], ['begin', 3], ['when does', 1], ['end', 1.5], ['date', 2], ['calendar', 3], ['timeline', 3],
      ['schedule', 2], ['module', 3], ['curriculum', 3], ['certificate', 3], ['mixer', 3],
      ['orientation', 3], ['five month', 3], ['what happens', 3], ['structure', 2],
    ],
    answer: () =>
      `The ${COHORT.label} cohort, start to finish:\n` +
      bullets([
        `Mentor applications open ${longDate(COHORT.mentorCallOpens)}; SYP applications ${longDate(COHORT.menteeCallOpens)}`,
        `Selection and matching: ${COHORT.matchingMonth}`,
        // In date order, whatever order the admin entered them in.
        ...[
          { date: COHORT.starts, note: 'Launch of the mentorship' },
          ...COHORT.keyDates,
          { date: COHORT.ends, note: 'Closure of the mentorship' },
        ]
          .sort((a, b) => a.date.localeCompare(b.date))
          .map((d) => `${d.note || 'Programme date'}: ${longDate(d.date)}`),
        `Programme meetings at ${COHORT.meetingTime}: ${COHORT.meetings.map((m) => longDate(m.date)).join(', ')} — details on /programs`,
        `Monthly modules: ${MODULES.map((m) => m.title).join('; ')}`,
      ]),
    follow: [ASK.time, ASK.match, ASK.apply],
  },
  {
    id: 'match',
    cues: [
      ['match', 4], ['matching', 4], ['pair', 3], ['pairing', 3], ['algorithm', 3], ['assign', 2],
      ['choose', 1.5], ['country', 1.5], ['border', 2], ['location', 1.5], ['same country', 3], ['language', 2],
    ],
    answer: () =>
      `Mentors and SYPs are matched by a scoring engine that shows its reasoning. It weighs ${sentenceList(
        MATCH_FACTORS.map((f) => `${f.label.charAt(0).toLowerCase()}${f.label.slice(1)} (${f.weight})`),
      )}. Where you live carries no weight — the programme pairs people across borders on purpose — and a mentor ` +
      'is never given more SYPs than they offered to take. More on /programs.',
    follow: [ASK.apply, ASK.dates, ASK.mentor],
  },
  {
    id: 'team',
    cues: [
      ['team', 2.5], ['who run', 4], ['director', 3], ['facilitator', 3], ['staff', 2], ['volunteer', 2],
      ['leadership', 3], ['lead', 1.5], ['organiser', 2], ['organizer', 2],
    ],
    answer: () => {
      const lines = GROUPS.filter((g) => g.members.length).map(
        (g) => `${g.title}: ${g.members.map((m) => `${m.name} (${m.role})`).join('; ')}`,
      );
      return `GHMe is run entirely by volunteers.\n${bullets(lines)}\n\nPhotos and bios on /team.`;
    },
    follow: [ASK.about, ASK.partners, ASK.contact],
  },
  {
    id: 'partners',
    cues: [
      ['partner', 4], ['partnership', 4], ['collaborat', 3], ['sponsor', 3], ['funder', 3], ['funding', 2],
      ['women in global health', 3], ['sdsn', 4], ['rotary', 4], ['network', 1],
    ],
    answer: () => `GHMe works with:\n${bullets(PARTNERS.map((p) => (p.since ? `${p.name} — ${p.since}` : p.name)))}\n\nWhat each partnership involves is on /partnerships.`,
    follow: [ASK.about, ASK.wmw, ASK.team],
  },
  {
    id: 'contact',
    cues: [
      ['contact', 4], ['email', 4], ['reach', 2], ['talk to', 2], ['speak to', 2], ['phone', 3],
      ['address', 3], ['where are you', 3], ['based', 2], ['office', 2], ['copenhagen', 3], ['denmark', 3],
    ],
    answer: () =>
      `Email the team at ${SITE.contactEmail} — they read every message. GHMe is a registered nonprofit in ` +
      `${SITE.location}, run entirely online. There's also a form on /contact.`,
    follow: [ASK.apply, ASK.team],
  },
  {
    id: 'socials',
    cues: [
      ['social', 4], ['instagram', 5], ['linkedin', 5], ['twitter', 5], ['facebook', 5], ['follow', 2.5],
      ['handle', 3], ['x com', 4],
    ],
    answer: () =>
      `You'll find GHMe on:\n${bullets(SITE.socials.map((s) => `${s.label} — ${s.href}`))}`,
    follow: [ASK.contact, ASK.about],
  },
  {
    id: 'wmw',
    cues: [
      ['women mentoring women', 6], ['wmw', 6], ['women', 3], ['woman', 3], ['female', 3], ['gender', 2],
      ['campaign', 2],
    ],
    answer: () =>
      'Women Mentoring Women is a dedicated track, run alongside the general programme since 2021, that matches female SYPs ' +
      'with senior women in global health — over the same five-month cycle, with the monthly modules adapted to the ' +
      'obstacles women more often face in the field. It runs with Women in Global Health. To take part, note your interest ' +
      'in the track when you apply. More on /women-mentoring-women.',
    follow: [ASK.apply, ASK.partners],
  },
  {
    id: 'about',
    cues: [
      ['about', 1.5], ['history', 3], ['how did', 4], ['start', 1], ['founded', 3], ['founder', 3], ['began', 2], ['origin', 3],
      ['mission', 3], ['vision', 3], ['value', 2], ['nonprofit', 3], ['non profit', 3], ['ngo', 3],
      ['what is ghme', 6], ['what do you do', 5], ['who are you', 4], ['what is global health mentorship', 6],
    ],
    answer: () =>
      `${SITE.name} pairs students and young professionals (SYPs) in global health with experienced mentors in other ` +
      'countries, through a five-month online programme run by volunteers. Its story:\n' +
      bullets(TIMELINE.map((t) => `${t.year} — ${t.title}`)) +
      '\n\nThe full history is on /about.',
    follow: [ASK.team, ASK.partners, ASK.apply],
  },
  {
    id: 'cost',
    cues: [
      ['cost', 5], ['fee', 5], ['price', 5], ['pay', 4], ['paid', 4], ['free', 4], ['money', 3],
      ['charge', 4], ['scholarship', 3], ['expensive', 4],
    ],
    answer: () =>
      `The site doesn't say anything about fees, so I won't guess. The team can confirm at ${SITE.contactEmail}.`,
    follow: [ASK.apply, ASK.contact],
  },
  {
    id: 'account',
    cues: [
      ['sign in', 4], ['log in', 4], ['login', 4], ['password', 4], ['account', 3], ['dashboard', 3],
      ['forgot', 3], ['locked', 3],
    ],
    answer: () =>
      'Accounts are created for selected mentors and SYPs: you get an email with a link to set a password, then sign in at ' +
      `/login. Forgotten passwords can be reset from the sign-in page. I can't see or change accounts — for anything else, ` +
      `email ${SITE.contactEmail}.`,
    follow: [ASK.apply, ASK.contact],
  },
  {
    id: 'blog',
    cues: [['blog', 4], ['news', 3], ['article', 3], ['post', 2], ['story', 2], ['stories', 2], ['update', 1.5]],
    answer: async () => {
      let posts: Awaited<ReturnType<typeof listPosts>> = [];
      try {
        posts = await listPosts({ status: 'published', limit: 3 });
      } catch {
        posts = [];
      }
      return posts.length
        ? `The latest from the blog:\n${bullets(posts.map((p) => `${p.title} — /blog/${p.slug}`))}`
        : 'No posts are published yet. New ones will appear on /blog.';
    },
    follow: [ASK.about, ASK.team],
  },
  // FAQs no topic above covers answer in their own words.
  ...FAQS.filter((f) => FAQ_CUES[f.q]).map(
    (f): Topic => ({
      id: `faq:${f.q}`,
      cues: FAQ_CUES[f.q]!,
      answer: () => f.a,
      follow: [ASK.apply, ASK.contact],
    }),
  ),
];

const GREETING = /^(hi|hello|hey|hiya|good (morning|afternoon|evening)|greetings|hola|bonjour|salut|jambo|habari)\b/;
const THANKS = /\b(thanks|thank you|thank u|cheers|appreciated?)\b/;
const ACK = /^(ok|okay|cool|great|nice|alright|sure|got it|perfect|awesome)\b/;

const normalise = (s: string) =>
  ` ${s
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    // One spelling, so one cue covers both.
    .replace(/\bprogram\b/g, 'programme')
    .replace(/\bprograms\b/g, 'programmes')
    .trim()} `;

const words = (text: string) => text.trim().split(' ').filter(Boolean).length;

const cueRegex = new Map<string, RegExp>();
function matches(text: string, cue: string) {
  let re = cueRegex.get(cue);
  if (!re) {
    // Whole words, with the common endings ("match" covers matched,
    // matching, matches). A cue ending in a bare stem ("collaborat",
    // "evaluat", "vacanc") takes any ending.
    const stem = /(at|anc)$/.test(cue);
    re = new RegExp(`\\b${cue.replace(/ /g, '\\s+')}${stem ? '[a-z]*' : '(s|es|ed|d|ing)?'}\\b`);
    cueRegex.set(cue, re);
  }
  return re.test(text);
}

function rank(text: string) {
  return TOPICS.map((topic) => ({
    topic,
    score: topic.cues.reduce((sum, [cue, weight]) => sum + (matches(text, cue) ? weight : 0), 0),
  })).sort((a, b) => b.score - a.score);
}

type Ranked = ReturnType<typeof rank>[number];

/** The topic a suggested question itself belongs to. */
const topicOf = (question: string) => rank(normalise(question))[0]?.topic.id;

/** Opens a message that continues the previous question rather than asking a new one. */
const FOLLOW_UP = /^(and|also|but|then|what about|how about|same for|for)\b/;

/** Topics that name who someone is, not what they're asking about. */
const PEOPLE = new Set(['mentor', 'syp']);

/** Below this, a topic is a guess, and the engine says so instead. */
const THRESHOLD = 2.5;

export async function localAnswer(turns: Turn[], today = new Date()): Promise<LocalAnswer> {
  const question = turns.at(-1)?.content ?? '';
  const text = normalise(question);
  const asked = new Set(turns.filter((t) => t.role === 'user').map((t) => normalise(t.content)));
  const pick = (list: string[]) => list.filter((q) => !asked.has(normalise(q))).slice(0, 3);
  const starters = [ASK.apply, ASK.time, ASK.match];

  let ranked = rank(text);
  const short = words(text) <= 6;

  // Pleasantries first: a "thanks" or "hi" must not be read as a follow-up.
  if (ranked[0]!.score < THRESHOLD && short) {
    if (THANKS.test(text) || ACK.test(text.trim())) {
      return { text: 'Is there anything else about the programme I can help with?', suggestions: pick(starters), topic: 'thanks' };
    }
    if (GREETING.test(text.trim())) {
      return {
        text: 'Hello! I can help with applying, the cohort calendar, how matching works, the time it takes, or who runs the programme. What would you like to know?',
        suggestions: pick(starters),
        topic: 'greeting',
      };
    }
  }

  let answered: Ranked[] = [];
  const previous = [...turns].reverse().find((t, i) => i > 0 && t.role === 'user');

  if (previous && FOLLOW_UP.test(text.trim())) {
    // A follow-up borrows from the previous question. "And what about the
    // dates?" names a new topic, however lightly — answer that. "And for
    // SYPs?" names only a person: the same question, about someone else.
    const current = ranked[0]!;
    const before = rank(normalise(previous.content))[0]!;
    if (current.score > 0 && !PEOPLE.has(current.topic.id)) answered = [current];
    else if (before.score >= THRESHOLD) answered = [before];
  } else {
    // Each part of the message is ranked on its own, so two questions asked
    // at once ("when can I apply, and how much time does it take?") get two
    // answers, in the order they were asked — and one strong phrase can't
    // drown out the other question.
    for (const clause of question.split(/[?;,]|\band\b|\balso\b/i)) {
      const best = rank(normalise(clause))[0];
      if (best && best.score >= THRESHOLD && !answered.some((a) => a.topic.id === best.topic.id)) answered.push(best);
    }
    // Cues spread across the clauses ("mentors and SYPs, time commitment")
    // still count together.
    if (!answered.length && ranked[0]!.score >= THRESHOLD) answered = [ranked[0]!];
    answered = answered.slice(0, 2);
  }

  if (answered.length) {
    const parts = await Promise.all(answered.map((a) => a.topic.answer(today)));
    const ids = answered.map((a) => a.topic.id);
    const follow = answered
      .flatMap((a) => a.topic.follow)
      .filter((q, i, all) => all.indexOf(q) === i && !ids.includes(topicOf(q) ?? ''));
    return { text: parts.join('\n\n'), suggestions: pick(follow), topic: answered[0]!.topic.id };
  }

  // Only advice about a person — "should I…", "my…", "for my mother" — gets
  // the medical reply. "Do you have mentors in TB diagnosis?" is a question
  // about the programme that the site simply doesn't answer.
  const clinical = safetyCheck(question);
  const personal = /\b(i|im|me|my|mine|myself|he|she|they|him|her|patient|child|baby|mother|father|friend)\b/.test(text);
  if (personal && clinical && (clinical.category === 'clinical' || clinical.category === 'medication')) {
    return {
      text: 'I can only help with questions about the mentorship programme. For medical advice, please talk to a qualified health professional.',
      suggestions: pick(starters),
      topic: null,
    };
  }

  return {
    text: `I couldn't find that on this site, and I'd rather not guess. The team can answer it at ${SITE.contactEmail}. I can help with applying, dates, matching, the time it takes, the team and partners.`,
    suggestions: pick(starters),
    topic: null,
  };
}

/**
 * What a message was about, for the console's analytics — the topic id, or
 * null when nothing on the site matched. Only the topic is ever recorded,
 * never the question: visitors type all sorts into a box like this.
 */
export function topicFor(turns: Turn[]): string | null {
  const best = rank(normalise(turns.at(-1)?.content ?? ''))[0];
  return best && best.score >= THRESHOLD ? best.topic.id : null;
}

/** Follow-up questions for a message, for the model path's answers too. */
export function suggestionsFor(turns: Turn[]): string[] {
  const text = normalise(turns.at(-1)?.content ?? '');
  const asked = new Set(turns.filter((t) => t.role === 'user').map((t) => normalise(t.content)));
  const best = rank(text)[0];
  const list = best && best.score >= THRESHOLD ? best.topic.follow : [ASK.apply, ASK.time, ASK.match];
  return list.filter((q) => !asked.has(normalise(q))).slice(0, 3);
}
