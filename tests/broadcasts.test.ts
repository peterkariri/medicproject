import { beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * Broadcasts under Messages: admin -> mentors, SYPs, coordinators;
 * coordinator -> their programme's mentors; mentor -> their own SYPs.
 * Real route handlers; cookie jar and mailer mocked.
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

const outbox: { to: string; subject: string }[] = [];
vi.mock('@/lib/auth/mailer', async (original) => {
  const real = await original<typeof import('@/lib/auth/mailer')>();
  return {
    ...real,
    sendMail: vi.fn(async (m: { to: string; subject: string }) => {
      outbox.push(m);
      return { delivered: true, transport: 'resend' };
    }),
  };
});

import * as listRoute from '@/app/api/broadcasts/route';
import * as readRoute from '@/app/api/broadcasts/[id]/read/route';
import * as emailRoute from '@/app/api/broadcasts/[id]/email/route';
import { SESSION_COOKIE, sessionCookieValue } from '@/lib/auth/session';
import { __resetAuthStore, createSession, createUser } from '@/lib/auth/store';
import { __resetRateLimits } from '@/lib/auth/rate-limit';
import { recipientsFor } from '@/lib/broadcasts';
import { categoryOf } from '@/lib/categories';
import { ALL_PROGRAMMES, __resetStore, getPeopleByRole, getPerson } from '@/lib/db';
import { mentorMentees } from '@/lib/lms';
import type { Role } from '@/lib/types';

const MENTOR = 'p-sarah-chen';
const MENTEE = 'p-sarah-jenkins'; // MENTOR's SYP
const COORD = 'p-priya-raman';
const ADMIN = 'p-nadia-farouk';

let seq = 0;
async function signInAs(role: Role, personId: string) {
  const person = getPerson(personId)!;
  const user = await createUser({
    email: `bc-${++seq}@example.org`,
    name: person.name,
    role,
    personId,
    password: 'CorrectHorse42',
    preVerified: true,
  });
  jar.set(SESSION_COOKIE, sessionCookieValue(await createSession(user.id, 'vitest')));
}

const req = (method: string, body?: unknown) =>
  new Request('https://ghmp.test/api/broadcasts', {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const json = async (res: Response) => (await res.json()) as { data?: any; error?: string };
const send = (body: unknown) => listRoute.POST(req('POST', body));
const draft = { title: 'Session reminder', body: 'Please book your next meeting.' };

beforeEach(() => {
  __resetStore();
  __resetAuthStore();
  __resetRateLimits();
  jar.clear();
  outbox.length = 0;
});

describe('who may send to whom', () => {
  it('lets an admin reach mentors, SYPs and coordinators, narrowed by form if asked', async () => {
    await signInAs('admin', ADMIN);
    const res = await send({ ...draft, audience: ['mentor', 'mentee', 'coordinator'] });
    expect(res.status).toBe(201);
    const all = ['mentor', 'mentee', 'coordinator'].flatMap((r) => getPeopleByRole(ALL_PROGRAMMES, r as Role));
    expect((await json(res)).data.recipients).toBe(all.length);

    const wmw = await send({ ...draft, audience: ['mentee'], category: 'wmw' });
    const wmwSyps = getPeopleByRole(ALL_PROGRAMMES, 'mentee').filter((p) => categoryOf(p) === 'wmw');
    expect((await json(wmw)).data.recipients).toBe(wmwSyps.length);
  });

  it('lets a coordinator reach only the mentors in their programme', async () => {
    await signInAs('coordinator', COORD);
    expect((await send({ ...draft, audience: ['mentee'] })).status).toBe(400);
    expect((await send({ ...draft, audience: ['mentor', 'coordinator'] })).status).toBe(400);
    const res = await send({ ...draft, audience: ['mentor'], category: 'wmw' });
    expect(res.status).toBe(201);
    const coord = getPerson(COORD)!;
    const theirs = getPeopleByRole(coord.programmeId, 'mentor');
    // A coordinator cannot narrow by form: the category is ignored.
    expect((await json(res)).data.recipients).toBe(theirs.length);
  });

  it('lets a mentor reach only their own SYPs', async () => {
    await signInAs('mentor', MENTOR);
    expect((await send({ ...draft, audience: ['mentor'] })).status).toBe(400);
    const res = await send({ ...draft, audience: ['mentee'] });
    expect(res.status).toBe(201);
    expect((await json(res)).data.recipients).toBe(mentorMentees(MENTOR).length);
    expect(recipientsFor(getPerson(MENTOR)!, ['mentee'], null).map((p) => p.id)).toContain(MENTEE);
  });

  it('refuses SYPs, and empty or oversized messages', async () => {
    await signInAs('mentee', MENTEE);
    expect((await send({ ...draft, audience: ['mentee'] })).status).toBe(403);
    await signInAs('admin', ADMIN);
    expect((await send({ ...draft, audience: [] })).status).toBe(400);
    expect((await send({ ...draft, title: ' ', audience: ['mentor'] })).status).toBe(400);
    expect((await send({ ...draft, body: 'x'.repeat(5001), audience: ['mentor'] })).status).toBe(400);
  });
});

describe('receiving', () => {
  it('shows it to recipients only, and counts who has read it', async () => {
    await signInAs('mentor', MENTOR);
    const id = (await json(await send({ ...draft, audience: ['mentee'] }))).data.id;

    await signInAs('mentee', MENTEE);
    const inbox = (await json(await listRoute.GET())).data;
    expect(inbox.composer).toBeNull();
    expect(inbox.inbox[0]).toMatchObject({ id, title: draft.title, read: false, fromRole: 'mentor' });
    expect((await readRoute.POST(req('POST'), ctx(id))).status).toBe(200);
    expect((await json(await listRoute.GET())).data.inbox[0].read).toBe(true);

    // Another mentor's SYP never sees it, and cannot mark it read.
    await signInAs('admin', ADMIN);
    expect((await json(await listRoute.GET())).data.inbox.find((i: any) => i.id === id)).toBeUndefined();
    expect((await readRoute.POST(req('POST'), ctx(id))).status).toBe(404);

    await signInAs('mentor', MENTOR);
    const sent = (await json(await listRoute.GET())).data.sent[0];
    expect(sent).toMatchObject({ id, read: 1, recipients: mentorMentees(MENTOR).length, to: 'My SYPs' });
  });

  it('emails a copy only when asked, only from the sender, and never twice', async () => {
    await signInAs('mentor', MENTOR);
    const plain = (await json(await send({ ...draft, audience: ['mentee'] }))).data.id;
    expect((await emailRoute.POST(req('POST', {}), ctx(plain))).status).toBe(404);

    const id = (await json(await send({ ...draft, audience: ['mentee'], email: true }))).data.id;
    const first = (await json(await emailRoute.POST(req('POST', {}), ctx(id)))).data;
    expect(first.sent).toBe(mentorMentees(MENTOR).filter((p) => p.email).length);
    expect(first.remaining).toBe(0);
    expect(outbox.every((m) => m.subject === draft.title)).toBe(true);
    const again = (await json(await emailRoute.POST(req('POST', {}), ctx(id)))).data;
    expect(again.sent).toBe(0);

    await signInAs('admin', ADMIN);
    expect((await emailRoute.POST(req('POST', {}), ctx(id))).status).toBe(404);
  });
});
