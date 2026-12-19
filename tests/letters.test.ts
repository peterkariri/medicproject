import { beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * The year's letters, through the real route: invites to everyone uploaded,
 * then — after matching — each mentor their SYPs and each SYP their mentor,
 * General and Women Mentoring Women apart, and nobody emailed twice.
 */
const jar = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    has: (name: string) => jar.has(name),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
  }),
  headers: async () => new Headers({ 'user-agent': 'vitest' }),
}));

const outbox: { to: string; subject: string; text: string; html: string }[] = [];
let failFor: string | null = null;
vi.mock('@/lib/auth/mailer', async (original) => {
  const real = await original<typeof import('@/lib/auth/mailer')>();
  return {
    ...real,
    mailerConfigured: () => true,
    mailTransport: () => 'resend',
    sendMail: vi.fn(async (m: { to: string; subject: string; text: string; html: string }) => {
      if (failFor && m.to === failFor) return { delivered: false, transport: 'resend', error: 'Mailbox does not exist' };
      outbox.push(m);
      return { delivered: true, transport: 'resend' };
    }),
  };
});

import * as letters from '@/app/api/admin/letters/route';
import * as batch from '@/app/api/matching/batch/route';
import * as menteesImport from '@/app/api/mentees/import/route';
import * as mentorsImport from '@/app/api/mentors/import/route';
import { SESSION_COOKIE, sessionCookieValue } from '@/lib/auth/session';
import { __resetAuthStore, createSession, createUser } from '@/lib/auth/store';
import { __resetRateLimits } from '@/lib/auth/rate-limit';
import { DEFAULT_SETTINGS, applySettings } from '@/lib/calendar';
import { store } from '@/lib/data/store';
import { __resetStore } from '@/lib/db';
import { resetMemoryMailLog } from '@/lib/letters';

const req = (method: string, path: string, body?: unknown) =>
  new Request(`https://globalhealthmentorships.test${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const json = async (res: Response) => (await res.json()) as { data?: any; error?: string };

async function signInAsAdmin() {
  const person = store.people.find((p) => p.role === 'admin')!;
  const user = await createUser({
    email: `admin-letters-${Date.now()}@example.org`,
    name: person.name,
    role: 'admin',
    personId: person.id,
    password: 'CorrectHorse42',
    preVerified: true,
  });
  jar.set(SESSION_COOKIE, sessionCookieValue(await createSession(user.id, 'vitest')));
}

const status = async (category: string) =>
  (await json(await letters.GET(req('GET', `/api/admin/letters?cohort=2027&category=${category}`)))).data;
const send = async (kind: string, role: string, category: string, skip: string[] = []) => {
  const res = await letters.POST(req('POST', '/api/admin/letters', { kind, role, cohort: '2027', category, skip }));
  return { status: res.status, ...(await json(res)) };
};

beforeEach(async () => {
  jar.clear();
  outbox.length = 0;
  failFor = null;
  __resetStore();
  __resetAuthStore();
  __resetRateLimits();
  resetMemoryMailLog();
  applySettings(DEFAULT_SETTINGS);

  const { startNewYear } = await import('@/lib/cohort-admin');
  await signInAsAdmin();
  expect((await startNewYear('2026', '2027')).ok).toBe(true);
  const rows = (prefix: string, n: number, extra = '') =>
    Array.from({ length: n }, (_, i) => `${prefix} ${i + 1},${prefix.toLowerCase().replace(/ /g, '')}${i + 1}@ex.org,Public health${extra}`).join('\n');
  const upload = async (route: typeof mentorsImport, path: string, category: string, csv: string) =>
    expect((await route.POST(req('POST', path, { csvContent: csv, category }))).status).toBe(200);
  await upload(mentorsImport, '/api/mentors/import', 'general', `name,email,specialty,capacity\n${rows('Gen Mentor', 1, ',4')}\n`);
  await upload(menteesImport, '/api/mentees/import', 'general', `name,email,specialty\n${rows('Gen SYP', 2)}\n`);
  await upload(mentorsImport, '/api/mentors/import', 'wmw', `name,email,specialty,capacity\n${rows('Wmw Mentor', 1, ',2')}\n`);
  await upload(menteesImport, '/api/mentees/import', 'wmw', `name,email,specialty\n${rows('Wmw SYP', 2)}\n`);
});

describe('invite letters', () => {
  it('goes out at upload as the full selection letter, and is not sent again', async () => {
    const wmwInvite = outbox.find((m) => m.to === 'wmwmentor1@ex.org')!;
    expect(wmwInvite.subject).toContain('Women Mentoring Women 2027');
    expect(wmwInvite.text).toContain('Women Mentoring Women');
    expect(wmwInvite.text).toContain('https://globalhealthmentorships.test/claim-account?code=');
    expect(wmwInvite.text).toContain('27 December 2026'); // the launch, from the calendar
    expect(outbox.find((m) => m.to === 'gensyp1@ex.org')!.subject).toContain('mentee — General programme 2027');

    const s = await status('wmw');
    expect(s.invite.mentor).toMatchObject({ total: 1, sent: 1, toSend: 0 });
    expect(s.invite.mentee).toMatchObject({ total: 2, sent: 2, toSend: 0 });
    const before = outbox.length;
    expect((await send('invite', 'mentor', 'wmw')).data).toMatchObject({ sent: 0, remaining: 0 });
    expect(outbox.length).toBe(before);
  });

  it('reaches people uploaded before letters were logged, keeps their link, and reports a bad address', async () => {
    const { resetMemoryMailLog: forget } = await import('@/lib/letters');
    forget(); // as on the live site: uploaded, but no record of a letter
    const earlier = outbox.find((m) => m.to === 'gensyp1@ex.org')!.text.match(/code=([\w-]+)/)![1];
    outbox.length = 0;
    failFor = 'gensyp2@ex.org';

    expect((await status('general')).invite.mentee).toMatchObject({ total: 2, toSend: 2 });
    const first = await send('invite', 'mentee', 'general');
    expect(first.data.sent).toBe(1);
    expect(first.data.failed).toEqual([expect.objectContaining({ email: 'gensyp2@ex.org', error: 'Mailbox does not exist' })]);
    // The same still-valid activation link, not a second one.
    expect(outbox[0].text).toContain(`code=${earlier}`);
    // Skipping the failure, nothing else is left.
    expect((await send('invite', 'mentee', 'general', [first.data.failed[0].personId])).data).toMatchObject({ sent: 0, remaining: 0 });
    expect((await status('general')).invite.mentee).toMatchObject({ sent: 1, toSend: 1 });
  });

  it('skips people who already have an account', async () => {
    const { resetMemoryMailLog: forget } = await import('@/lib/letters');
    forget();
    const syp = store.people.find((p) => p.email === 'wmwsyp1@ex.org')!;
    await createUser({ email: syp.email, name: syp.name, role: 'mentee', personId: syp.id, password: 'CorrectHorse42', preVerified: true });
    expect((await status('wmw')).invite.mentee).toMatchObject({ total: 2, active: 1, toSend: 1 });
  });
});

describe('match letters', () => {
  it('tell each mentor their SYPs and each SYP their mentor, programme by programme', async () => {
    expect((await json(await batch.POST(req('POST', '/api/matching/batch')))).data.matchedCount).toBe(4);
    outbox.length = 0;

    expect((await status('general')).match).toMatchObject({ mentor: { total: 1, toSend: 1 }, mentee: { total: 2, toSend: 2 } });
    expect((await send('match', 'mentor', 'general')).data).toMatchObject({ sent: 1, remaining: 0 });
    const toMentor = outbox.at(-1)!;
    expect(toMentor.to).toBe('genmentor1@ex.org');
    expect(toMentor.subject).toBe('Your 2027 mentees — General programme');
    expect(toMentor.text).toContain('gensyp1@ex.org');
    expect(toMentor.text).toContain('gensyp2@ex.org');
    expect(toMentor.text).not.toContain('wmwsyp');

    // An SYP's letter names the mentor and the sessions the mentor booked.
    const pairing = store.mentorships.find((m) => store.people.find((p) => p.id === m.menteeId)?.email === 'wmwsyp1@ex.org')!;
    store.meetings.push({
      id: 'mt-letter',
      mentorshipId: pairing.id,
      title: 'First session',
      startsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      durationMin: 45,
      status: 'scheduled',
      modality: 'video',
    });
    expect((await send('match', 'mentee', 'wmw')).data).toMatchObject({ sent: 2, remaining: 0 });
    const toSyp = outbox.find((m) => m.to === 'wmwsyp1@ex.org')!;
    expect(toSyp.subject).toBe('Meet your mentor — Women Mentoring Women 2027');
    expect(toSyp.text).toContain('Wmw Mentor 1 <wmwmentor1@ex.org>');
    expect(toSyp.text).toContain('First session');
    expect(toSyp.html).toContain('Your schedule');

    // Pressing again sends nothing more.
    expect((await send('match', 'mentee', 'wmw')).data).toMatchObject({ sent: 0, remaining: 0 });
    expect((await status('wmw')).match.mentee).toMatchObject({ sent: 2, toSend: 0 });
  });

  it('send a mentor a new letter when they gain an SYP', async () => {
    await batch.POST(req('POST', '/api/matching/batch'));
    await send('match', 'mentor', 'general');
    expect((await status('general')).match.mentor.toSend).toBe(0);

    await menteesImport.POST(req('POST', '/api/mentees/import', { csvContent: 'name,email,specialty\nGen SYP 3,gensyp3@ex.org,Public health\n', category: 'general' }));
    await batch.POST(req('POST', '/api/matching/batch'));
    expect((await status('general')).match.mentor.toSend).toBe(1);
  });

  it('refuse to send when email is not set up', async () => {
    const mailer = await import('@/lib/auth/mailer');
    vi.spyOn(mailer, 'mailerConfigured').mockReturnValueOnce(false);
    const res = await send('invite', 'mentor', 'general');
    expect(res.status).toBe(400);
    expect(res.error).toContain('RESEND_API_KEY');
  });
});
