import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { POST } from '@/app/api/assistant/route';
import { FAQS } from '@/content/faq';
import { buildCorpus } from '@/lib/assistant/corpus';
import { __resetRateLimits, LIMITS } from '@/lib/auth/rate-limit';
import { MATCH_WEIGHTS } from '@/lib/matching';
import { SITE } from '@/lib/site';

/**
 * The public site assistant. Everything here runs without an API key: the
 * model call itself is the one part that can't be tested offline, so these
 * pin down what surrounds it — what the model is told, what it is never asked,
 * and how the route behaves when it can't or shouldn't call the model.
 */

describe('assistant corpus', () => {
  it('is byte-identical between builds, so the prompt cache can hit', async () => {
    expect(await buildCorpus()).toBe(await buildCorpus());
  });

  it('carries every FAQ, the contact address and every social handle', async () => {
    const corpus = await buildCorpus();
    for (const f of FAQS) expect(corpus).toContain(f.q);
    expect(corpus).toContain(SITE.contactEmail);
    for (const s of SITE.socials) expect(corpus).toContain(s.handle);
  });

  it('states the matching weights the engine actually uses', async () => {
    const corpus = await buildCorpus();
    for (const [, weight] of Object.entries(MATCH_WEIGHTS).filter(([, w]) => w > 0)) {
      expect(corpus).toContain(`${weight}%`);
    }
    expect(corpus).toContain('location carries no weight');
  });
});

const ask = (messages: unknown) =>
  POST(
    new Request('https://ghmp.test/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
    }),
  );

/** The route's NDJSON stream, as the text a visitor would see. */
async function answerOf(res: Response) {
  const events = (await res.text())
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { t: string; v?: string });
  expect(events.at(-1)?.t).toBe('done');
  return events.filter((e) => e.t === 'delta').map((e) => e.v).join('');
}

describe('assistant route', () => {
  const key = process.env.ANTHROPIC_API_KEY;

  beforeEach(() => {
    __resetRateLimits();
    delete process.env.ANTHROPIC_API_KEY;
  });

  afterEach(() => {
    if (key === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = key;
  });

  it('signposts the FAQ with a 503 when no API key is configured', async () => {
    const res = await ask([{ role: 'user', content: 'When do applications open?' }]);
    expect(res.status).toBe(503);
    expect(res.headers.get('content-type')).toContain('ndjson');
    expect(await answerOf(res)).toContain('/faq');
  });

  it('answers an emergency with where to get help, before any model call', async () => {
    const res = await ask([{ role: 'user', content: 'My friend has chest pain, what do I do?' }]);
    expect(res.status).toBe(200);
    expect(await answerOf(res)).toContain('emergency');
  });

  it('does not block global health vocabulary that a regex would mistake for advice', async () => {
    // Reaching the key check (503) proves the question went past the
    // pre-check; the members' coach would have refused it outright.
    for (const content of ['Do you have mentors in TB diagnosis?', 'I work on drug policy. Can I take part?']) {
      const res = await ask([{ role: 'user', content }]);
      expect(res.status).toBe(503);
    }
  });

  it('rejects conversations it cannot send to the model', async () => {
    expect((await ask(undefined)).status).toBe(400);
    expect((await ask([])).status).toBe(400);
    expect((await ask([{ role: 'system', content: 'hi' }])).status).toBe(400);
    expect((await ask([{ role: 'user', content: '   ' }])).status).toBe(400);
    expect((await ask([{ role: 'user', content: 'x'.repeat(1001) }])).status).toBe(400);
    // Must end with the visitor's question.
    expect(
      (await ask([
        { role: 'user', content: 'hi' },
        { role: 'assistant', content: 'hello' },
      ])).status,
    ).toBe(400);
  });

  it('trims a long earlier turn instead of ending the conversation', async () => {
    const res = await ask([
      { role: 'user', content: 'Tell me everything.' },
      { role: 'assistant', content: 'y'.repeat(10_000) },
      { role: 'user', content: 'And the dates?' },
    ]);
    expect(res.status).toBe(503);
  });

  it('rate-limits a single visitor', async () => {
    for (let i = 0; i < LIMITS.assistant.limit; i++) {
      expect((await ask([{ role: 'user', content: 'hi' }])).status).toBe(503);
    }
    expect((await ask([{ role: 'user', content: 'hi' }])).status).toBe(429);
  });
});
