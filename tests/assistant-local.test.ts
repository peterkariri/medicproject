import { describe, expect, it } from 'vitest';
import { localAnswer, suggestionsFor } from '@/lib/assistant/local';
import { SITE } from '@/lib/site';

/**
 * The assistant's built-in engine — what visitors get with no API key, and
 * whenever a model call fails. Questions are phrased the way people actually
 * type them, not the way the FAQ words them.
 */
const ask = (...questions: string[]) => {
  const turns = questions.flatMap((content, i) =>
    i < questions.length - 1
      ? [{ role: 'user' as const, content }, { role: 'assistant' as const, content: '…' }]
      : [{ role: 'user' as const, content }],
  );
  return localAnswer(turns, new Date('2026-10-21T12:00:00Z'));
};

describe('local assistant: routing', () => {
  it.each([
    ['When can I apply?', 'apply'],
    ['what is the deadline for applications', 'apply'],
    ['How do I sign up', 'apply'],
    ['Who can be a mentor?', 'mentor'],
    ['how do i become a mentor', 'mentor'],
    ['I want to be a mentee', 'syp'],
    ['What is an SYP and what do they get?', 'syp'],
    ['How much time does it take?', 'time'],
    ['how many hours a month for mentors', 'time'],
    ['When does the program start?', 'dates'],
    ['will I get a certificate', 'dates'],
    ['How are mentors and SYPs matched?', 'match'],
    ['do I need to be in the same country as my mentor', 'match'],
    ['Who runs the programme?', 'team'],
    ['who is the director', 'team'],
    ['Who are your partners?', 'partners'],
    ['How do I contact the team?', 'contact'],
    ['where are you based', 'contact'],
    ["what's your instagram", 'socials'],
    ['What is Women Mentoring Women?', 'wmw'],
    ['How did the programme start?', 'about'],
    ['what is ghme', 'about'],
    ['is it free?', 'cost'],
    ['how much does it cost', 'cost'],
    ['I forgot my password', 'account'],
    ['can I volunteer with you', 'faq:How can I join the team?'],
    ["I applied last year and wasn't accepted, can I apply again?", "faq:I applied before and wasn't accepted — can I apply again?"],
  ])('%s → %s', async (question, topic) => {
    expect((await ask(question)).topic).toBe(topic);
  });
});

describe('local assistant: conversation', () => {
  it('answers from the calendar, in the present tense of the cohort year', async () => {
    const { text } = await ask('When can I apply?');
    expect(text).toContain('SYP applications');
    expect(text).toContain('31 October 2026');
    expect(text).toContain('/contact');
  });

  it('answers two questions asked at once', async () => {
    const { text } = await ask('When can I apply, and how much time does it take?');
    expect(text).toContain('31 October 2026');
    expect(text).toContain('eight hours a month');
  });

  it('carries a short follow-up on from the previous question', async () => {
    expect((await ask('How are mentors and SYPs matched?', 'and what about the dates?')).topic).toBe('dates');
    expect((await ask('When can mentors apply?', 'and for SYPs?')).topic).toBe('apply');
  });

  it('greets, and takes thanks as thanks rather than as a follow-up', async () => {
    expect((await ask('hi')).topic).toBe('greeting');
    expect((await ask('When can I apply?', 'thanks!')).topic).toBe('thanks');
    expect((await ask('When can I apply?', 'ok')).topic).toBe('thanks');
  });

  it('suggests next questions, never one already asked', async () => {
    const first = await ask('When can I apply?');
    expect(first.suggestions.length).toBeGreaterThan(0);
    expect(first.suggestions).not.toContain('When can I apply?');
    const next = await ask('When can I apply?', first.suggestions[0]!);
    expect(next.suggestions).not.toContain(first.suggestions[0]);
  });

  it('every suggestion it offers is itself answerable', async () => {
    const seen = new Set<string>();
    const queue = ['When can I apply?', 'hi', 'Who runs the programme?', 'What is Women Mentoring Women?'];
    while (queue.length) {
      const q = queue.shift()!;
      if (seen.has(q)) continue;
      seen.add(q);
      const a = await ask(q);
      if (q !== 'hi') expect(a.topic, q).not.toBeNull();
      queue.push(...a.suggestions);
    }
    expect(seen.size).toBeGreaterThan(8);
  });
});

describe('local assistant: limits', () => {
  it("says so when the site doesn't cover something, and points to the team", async () => {
    const a = await ask('What is the capital of Peru?');
    expect(a.topic).toBeNull();
    expect(a.text).toContain(SITE.contactEmail);
  });

  it('does not invent a fee', async () => {
    const { text } = await ask('is there a fee?');
    expect(text).toMatch(/doesn't say|won't guess/);
  });

  it('declines personal medical advice', async () => {
    const { text, topic } = await ask('what dose of ibuprofen should I take for a fever?');
    expect(topic).toBeNull();
    expect(text).toContain('qualified health professional');
  });

  it('offers follow-ups for model answers too', () => {
    expect(suggestionsFor([{ role: 'user', content: 'How are mentors and SYPs matched?' }]).length).toBeGreaterThan(0);
  });
});
