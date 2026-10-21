import { beforeEach, describe, expect, it } from 'vitest';
import { POST as assistant } from '@/app/api/assistant/route';
import { POST as events } from '@/app/api/events/route';
import { __resetRateLimits } from '@/lib/auth/rate-limit';
import { __resetStore } from '@/lib/db';
import { dailyCounts, summarise } from '@/lib/site-events';

/**
 * The admin console's website analytics: anonymous counts of public page
 * views and of what the site assistant is asked about.
 */
const view = (path: unknown) =>
  events(
    new Request('https://ghmp.test/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path }),
    }),
  );

beforeEach(() => {
  __resetStore();
  __resetRateLimits();
  delete process.env.ANTHROPIC_API_KEY;
});

describe('page counter', () => {
  it('counts public pages, and only public pages', async () => {
    for (const ok of ['/', '/about', '/blog/some-post', '/faq']) expect((await view(ok)).status, ok).toBe(204);
    for (const bad of ['/admin', '/dashboard', '/api/session', 'https://evil.example', '/about?x=<script>', 42, null]) {
      expect((await view(bad)).status, String(bad)).toBe(400);
    }
    const site = summarise((await dailyCounts(30)).rows);
    expect(site.pageViews).toBe(4);
    expect(site.topPages.map((p) => p.path)).toEqual(expect.arrayContaining(['/', '/about', '/faq', '/blog/some-post']));
  });

  it('fills every day of the window, zeros included, ending today', () => {
    const now = new Date('2026-10-21T12:00:00Z');
    const site = summarise([{ kind: 'page_view', label: '/', day: '2026-10-20', count: 3 }], 7, now);
    expect(site.viewsByDay).toHaveLength(7);
    expect(site.viewsByDay.at(-1)).toEqual({ date: '2026-10-21', value: 0 });
    expect(site.viewsByDay.at(-2)).toEqual({ date: '2026-10-20', value: 3 });
  });
});

describe('assistant topics', () => {
  it('counts what was asked about — never the question — and what went unanswered', async () => {
    const ask = (content: string) =>
      assistant(
        new Request('https://ghmp.test/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: [{ role: 'user', content }] }),
        }),
      ).then((r) => r.text());
    await ask('When can I apply?');
    await ask('When do applications open?');
    await ask('What is the capital of Peru?');
    // Recording happens after the answer; give it a tick.
    await new Promise((r) => setTimeout(r, 20));

    const { rows } = await dailyCounts(30);
    expect(rows.every((r) => !r.label.includes('Peru'))).toBe(true);
    const site = summarise(rows);
    expect(site.questions).toBe(3);
    expect(site.unanswered).toBe(1);
    expect(site.topTopics[0]).toEqual({ topic: 'apply', count: 2 });
  });
});
