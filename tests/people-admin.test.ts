import { beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * The admin's People page actions, through the real route: send or resend an
 * invite, block (which really stops sign-in, invites and matching), unblock,
 * and delete (which takes their pairings with them).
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

const outbox: { to: string; subject: string; text: string }[] = [];
vi.mock('@/lib/auth/mailer', async (original) => {
  const real = await original<typeof import('@/lib/auth/mailer')>();
  return {
    ...real,
    mailerConfigured: () => true,
    mailTransport: () => 'resend',
    sendMail: vi.fn(async (m: { to: string; subject: string; text: string }) => {
      outbox.push(m);
      return { delivered: true, transport: 'resend' };
    }),
  };
});

import * as people from '@/app/api/admin/people/route';
import * as batch from '@/app/api/matching/batch/route';
import * as menteesImport from '@/app/api/mentees/import/route';
import * as mentorsImport from '@/app/api/mentors/import/route';
import { login, redeemInvite } from '@/lib/auth/service';
import { SESSION_COOKIE, readAuth, sessionCookieValue } from '@/lib/auth/session';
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
const act = async (action: string, ids: string[]) => {
  const res = await people.POST(req('POST', '/api/admin/people', { action, ids }));
  return { status: res.status, ...(await json(res)) };
};
const list = async () => (await json(await people.GET())).data.people as any[];
const byEmail = (email: string) => store.people.find((p) => p.email === email)!;

let adminCookie = '';
beforeEach(async () => {
  jar.clear();
  outbox.length = 0;
  __resetStore();
  __resetAuthStore();
  __resetRateLimits();
  resetMemoryMailLog();
  applySettings(DEFAULT_SETTINGS);

  const admin = store.people.find((p) => p.role === 'admin')!;
  const user = await createUser({ email: 'admin-people@example.org', name: admin.name, role: 'admin', personId: admin.id, password: 'CorrectHorse42', preVerified: true });
  adminCookie = sessionCookieValue(await createSession(user.id, 'vitest'));
  jar.set(SESSION_COOKIE, adminCookie);

  const { startNewYear } = await import('@/lib/cohort-admin');
  expect((await startNewYear('2026', '2027')).ok).toBe(true);
  await mentorsImport.POST(req('POST', '/api/mentors/import', { csvContent: 'name,email,specialty,capacity\nMia Mentor,mia@ex.org,Surgery,2\n', category: 'general' }));
  await menteesImport.POST(req('POST', '/api/mentees/import', { csvContent: 'name,email,specialty\nSam Syp,sam@ex.org,Surgery\nTia Syp,tia@ex.org,Surgery\n', category: 'general' }));
});

describe('the people list', () => {
  it('shows everyone with their role, year, programme and invite state', async () => {
    const rows = await list();
    expect(rows.length).toBe(store.people.length);
    expect(rows.find((r) => r.email === 'mia@ex.org')).toMatchObject({ role: 'mentor', category: 'general', cohorts: ['2027'], account: 'invited', blocked: false });
    expect(rows.find((r) => r.email === 'admin-people@example.org' || r.role === 'admin')).toBeTruthy();
  });
});

describe('send invite', () => {
  it('resends to someone already invited, with the same link, and skips people with an account', async () => {
    const first = outbox.find((m) => m.to === 'sam@ex.org')!.text.match(/code=([\w-]+)/)![1];
    outbox.length = 0;
    const sam = byEmail('sam@ex.org');
    const res = await act('invite', [sam.id]);
    expect(res.data.results).toEqual([{ id: sam.id, ok: true }]);
    expect(outbox).toHaveLength(1);
    expect(outbox[0].text).toContain(`code=${first}`);

    await createUser({ email: 'tia@ex.org', name: 'Tia Syp', role: 'mentee', personId: byEmail('tia@ex.org').id, password: 'CorrectHorse42', preVerified: true });
    const skipped = await act('invite', [byEmail('tia@ex.org').id]);
    expect(skipped.data.results[0]).toMatchObject({ ok: false, error: expect.stringContaining('Already has an account') });
  });
});

describe('send invite to someone saved without a programme', () => {
  it("gives them the admin's programme instead of failing", async () => {
    const admin = store.people.find((p) => p.role === 'admin')!;
    const sam = byEmail('sam@ex.org');
    store.invites.length = 0; // no link yet, so a new one is made
    (sam as { programmeId: string | null }).programmeId = null;

    const res = await act('invite', [sam.id]);
    expect(res.data.results[0]).toEqual({ id: sam.id, ok: true });
    expect(store.invites.at(-1)).toMatchObject({ personId: sam.id, programmeId: admin.programmeId });
    expect(sam.programmeId).toBe(admin.programmeId);
  });
});

describe('block', () => {
  it('stops sign-in, open sessions, invite links and matching, and unblock restores it', async () => {
    const tia = byEmail('tia@ex.org');
    const user = await createUser({ email: 'tia@ex.org', name: 'Tia Syp', role: 'mentee', personId: tia.id, password: 'CorrectHorse42', preVerified: true });
    const tiaCookie = sessionCookieValue(await createSession(user.id, 'vitest'));
    const sam = byEmail('sam@ex.org');
    const samCode = outbox.find((m) => m.to === 'sam@ex.org')!.text.match(/code=([\w-]+)/)![1];

    expect((await act('block', [tia.id, sam.id])).data.results.every((r: any) => r.ok)).toBe(true);

    jar.set(SESSION_COOKIE, tiaCookie);
    expect(await readAuth()).toBeNull(); // signed out at once
    expect(await login('tia@ex.org', 'CorrectHorse42')).toMatchObject({ ok: false, error: expect.stringContaining('blocked') });
    expect((await redeemInvite(samCode, 'CorrectHorse42!')).ok).toBe(false);

    jar.set(SESSION_COOKIE, adminCookie);
    const matched = await json(await batch.POST(req('POST', '/api/matching/batch')));
    expect(matched.data.matchedCount).toBe(0); // both SYPs blocked
    expect((await list()).find((r) => r.id === tia.id).blocked).toBe(true);
    expect((await act('invite', [sam.id])).data.results[0]).toMatchObject({ ok: false, error: expect.stringContaining('Blocked') });

    await act('unblock', [tia.id, sam.id]);
    expect(await login('tia@ex.org', 'CorrectHorse42')).toMatchObject({ ok: true });
    jar.set(SESSION_COOKIE, adminCookie); // signing in as Tia replaced the admin's cookie
    // Their old link was cancelled; a resend makes a new one that works.
    outbox.length = 0;
    expect((await act('invite', [sam.id])).data.results[0].ok).toBe(true);
    const fresh = outbox[0].text.match(/code=([\w-]+)/)![1];
    expect(fresh).not.toBe(samCode);
    expect((await redeemInvite(fresh, 'CorrectHorse42!')).ok).toBe(true);
  });

  it('will not block or delete your own account', async () => {
    const admin = store.people.find((p) => p.role === 'admin')!;
    expect((await act('block', [admin.id])).status).toBe(400);
    expect((await act('delete', [admin.id])).status).toBe(400);
  });
});

describe('delete', () => {
  it('removes the person and their pairings, leaving their SYPs free to match again', async () => {
    expect((await json(await batch.POST(req('POST', '/api/matching/batch')))).data.matchedCount).toBe(2);
    const mia = byEmail('mia@ex.org');
    expect((await list()).find((r) => r.id === mia.id).pairings).toBe(2);

    expect((await act('delete', [mia.id])).data.results[0].ok).toBe(true);
    expect(store.people.some((p) => p.id === mia.id)).toBe(false);
    expect(store.mentorships.some((m) => m.mentorId === mia.id)).toBe(false);
    expect((await list()).some((r) => r.id === mia.id)).toBe(false);
  });
});
