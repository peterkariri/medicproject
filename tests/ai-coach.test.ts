import { beforeEach, describe, expect, it } from 'vitest';
import { __resetStore, getPerson } from '@/lib/db';
import { answer, briefingFor, nudgeFor } from '@/lib/ai-coach';
import type { Person, Role } from '@/lib/types';

/**
 * The coach answers from live platform state rather than a language model, so
 * these assert two things: that ordinary phrasings resolve to the right intent,
 * and that the figures quoted back are the ones actually in the store.
 */

const MENTEE = 'p-sarah-jenkins';
const MENTOR = 'p-sarah-chen';

let mentee: Person;
let mentor: Person;

beforeEach(() => {
  __resetStore();
  mentee = getPerson(MENTEE)!;
  mentor = getPerson(MENTOR)!;
});

const ask = (q: string, who: Person = mentee, role: Role = 'mentee') => answer(q, who, role).text;

/** The fallback wording, used to assert a question did *not* fall through. */
const MISSED = "I can't answer that one";

describe('intent matching', () => {
  it('answers the most obvious question a mentee can ask', () => {
    // This used to fall through to "I don't have a specific answer for that
    // yet" — no rule covered plain progress questions at all.
    const reply = ask('How is my mentorship doing?');
    expect(reply).not.toContain(MISSED);
    expect(reply).toContain('Dr. Sarah Chen');
    expect(reply).toMatch(/\d+%/);
  });

  it.each([
    'how are things going?',
    'am I on track?',
    'what is the status of my mentorship?',
    'how is my pairing progressing?',
  ])('resolves the phrasing %j', (question) => {
    expect(ask(question)).not.toContain(MISSED);
  });

  it('explains the health score when asked how it works', () => {
    expect(ask('How is my health score calculated?')).toContain('cadence');
    expect(ask('what does the health score mean?')).toContain('cadence');
  });

  it('identifies the weakest driver rather than re-explaining the formula', () => {
    const reply = ask('What is dragging my score down?');
    expect(reply).not.toContain(MISSED);
    expect(reply).toMatch(/weakest|room/i);
  });

  it('answers session and cadence questions with real counts', () => {
    const reply = ask('how many sessions have we done?');
    expect(reply).toMatch(/\d+ of \d+ sessions/);
  });

  it('answers goal questions for a mentee', () => {
    expect(ask('how are my goals going?')).toMatch(/\d+ of \d+ goals/);
  });

  it('answers roadmap questions from the milestone list', () => {
    const reply = ask('what milestones do I have left?');
    expect(reply).not.toContain(MISSED);
    expect(reply).toMatch(/milestones/i);
  });

  it('describes what it can do when asked for help', () => {
    const reply = ask('what can you help me with?');
    expect(reply).toContain('live data');
  });
});

describe('scoring beats list order', () => {
  it('does not let a stray keyword hijack an unrelated question', () => {
    // "/short/" as a bare substring used to claim "what should I do next?",
    // answering with a specialty-supply report.
    const reply = ask('what should I do next?');
    expect(reply).not.toMatch(/supply|shortage/i);
  });

  it('does not let "down" claim an unrelated question', () => {
    // "/down/" matched "download" and returned the weakest-factor answer.
    const reply = ask('how do I download my CV?');
    expect(reply).not.toMatch(/weakest driver/i);
  });

  it('prefers the intent with more matching signals', () => {
    // Mentions both "score" and "health", but is clearly the explainer.
    expect(ask('how is the health score calculated?')).toContain('cadence');
  });
});

describe('role scoping', () => {
  it('keeps programme triage away from mentees', () => {
    // A mentee has no business getting the at-risk queue.
    const reply = ask('who is at risk?');
    expect(reply).not.toMatch(/prioritise these/i);
  });

  it('gives coordinators the at-risk queue', () => {
    const reply = answer('who should I intervene with first?', mentee, 'coordinator').text;
    expect(reply).toMatch(/prioritise|below the intervention threshold/i);
  });

  it('gives coordinators a programme summary', () => {
    const reply = answer('how is the programme tracking?', mentee, 'coordinator').text;
    expect(reply).toMatch(/active pairings/i);
  });

  it('routes a mentor’s goal question to their review queue', () => {
    const reply = answer('which goals need my review?', mentor, 'mentor').text;
    expect(reply).toMatch(/review|queue is clear/i);
  });

  it('tailors the capability blurb to the role', () => {
    expect(answer('what can you do?', mentee, 'coordinator').text).toMatch(/intervention/i);
    expect(answer('what can you do?', mentee, 'mentee').text).toMatch(/your mentorship/i);
  });
});

describe('fallback', () => {
  it('says plainly that it cannot answer, and offers what it can', () => {
    const reply = answer('what is the capital of Kenya?', mentee, 'mentee');
    expect(reply.text).toContain(MISSED);
    expect(reply.suggestions.length).toBeGreaterThan(0);
  });

  it('returns the briefing for an empty question', () => {
    expect(answer('', mentee, 'mentee').text).toBe(briefingFor(mentee, 'mentee').text);
  });
});

describe('grounding', () => {
  it('briefs on the signed-in person, not a fixed demo identity', () => {
    const menteeBrief = briefingFor(mentee, 'mentee').text;
    const mentorBrief = briefingFor(mentor, 'mentor').text;
    expect(menteeBrief).not.toBe(mentorBrief);
  });

  it('always produces a nudge', () => {
    for (const role of ['mentee', 'mentor', 'coordinator', 'institution', 'admin'] as Role[]) {
      expect(nudgeFor(role === 'mentor' ? mentor : mentee, role).length).toBeGreaterThan(0);
    }
  });
});
