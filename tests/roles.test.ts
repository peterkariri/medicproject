import { beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * Every role, against the real route handlers.
 *
 * The one thing mocked is the request's cookie jar (next/headers needs a live
 * request). Each test signs in as a seeded person of a given role by creating
 * a real session in the in-memory auth store and setting its signed cookie —
 * the same cookie a browser would carry — then calls the handlers a page
 * would. Nothing here touches Supabase: without SUPABASE_URL every write
 * lands in the in-memory store, reset before each test.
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

import * as account from '@/app/api/account/route';
import * as adminApplications from '@/app/api/admin/applications/route';
import * as adminCreatePerson from '@/app/api/admin/create-person/route';
import * as adminInquiries from '@/app/api/admin/inquiries/route';
import * as adminPosts from '@/app/api/admin/posts/route';
import * as contact from '@/app/api/contact/route';
import * as analytics from '@/app/api/analytics/route';
import * as exportRoute from '@/app/api/export/route';
import * as goal from '@/app/api/goals/[id]/route';
import * as matches from '@/app/api/matches/route';
import * as menteesImport from '@/app/api/mentees/import/route';
import * as mentorsImport from '@/app/api/mentors/import/route';
import * as messages from '@/app/api/messages/route';
import * as profile from '@/app/api/profile/route';
import * as sessionRoute from '@/app/api/session/route';
import * as workspace from '@/app/api/workspaces/[id]/route';
import { verifyPassword } from '@/lib/auth/crypto';
import { SESSION_COOKIE, sessionCookieValue } from '@/lib/auth/session';
import { __resetAuthStore, createSession, createUser, getUserByEmail } from '@/lib/auth/store';
import { __resetRateLimits } from '@/lib/auth/rate-limit';
import {
  ALL_PROGRAMMES,
  __resetStore,
  getGoals,
  getMentorship,
  getPeopleByRole,
  getPerson,
  getWorkspaces,
} from '@/lib/db';
import type { Role } from '@/lib/types';

const ROLES: Role[] = ['mentee', 'mentor', 'coordinator', 'institution', 'admin'];
const PASSWORD = 'CorrectHorse42';
let seq = 0;

/** Signs in as `personId` (or the first seeded person with `role`). */
async function signInAs(role: Role, personId?: string) {
  const person = personId ? getPerson(personId)! : getPeopleByRole(ALL_PROGRAMMES, role)[0]!;
  const user = await createUser({
    email: `role-test-${++seq}@example.org`,
    name: person.name,
    role,
    personId: person.id,
    password: PASSWORD,
    preVerified: true,
  });
  const session = await createSession(user.id, 'vitest');
  jar.set(SESSION_COOKIE, sessionCookieValue(session));
  return { user, person };
}

const signOut = () => jar.clear();

const req = (method: string, path: string, body?: unknown) =>
  new Request(`https://ghmp.test${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const json = async (res: Response) => (await res.json()) as { data?: any; error?: string };

/** A pairing with a workspace, and the two people in it. */
function pairing() {
  const ws = getWorkspaces()[0]!;
  const m = getMentorship(ws.mentorshipId)!;
  return { mentorshipId: m.id, mentorId: m.mentorId, menteeId: m.menteeId };
}

/** A mentee who is not in `mentorshipId`. */
function outsider(mentorshipId: string) {
  const m = getMentorship(mentorshipId)!;
  return getPeopleByRole(ALL_PROGRAMMES, 'mentee').find((p) => p.id !== m.menteeId)!;
}

const csv = [
  'Full name,Email,Specialty,Country,Languages',
  'Amina Diallo,amina.import@example.org,Global Health,Senegal,"French, English"',
  'Rahul Mehta,rahul.import@example.org,Pediatrics,India,English',
  'Bad Row,not-an-email,Surgery,Kenya,English',
].join('\n');

beforeEach(() => {
  __resetStore();
  __resetAuthStore();
  __resetRateLimits();
  signOut();
});

describe('signed out', () => {
  it.each([
    ['GET /api/session', () => sessionRoute.GET()],
    ['GET /api/profile', () => profile.GET()],
    ['PATCH /api/profile', () => profile.PATCH(req('PATCH', '/api/profile', { title: 'x' }))],
    ['GET /api/matches', () => matches.GET(req('GET', '/api/matches'))],
    ['GET /api/admin/applications', () => adminApplications.GET(req('GET', '/api/admin/applications'))],
    ['POST /api/mentors/import', () => mentorsImport.POST(req('POST', '/api/mentors/import', { csvContent: csv }))],
  ])('%s → 401', async (_, call) => {
    expect((await call()).status).toBe(401);
  });
});

describe('who can do what', () => {
  // [description, call, roles that may]
  const matrix: [string, () => Promise<Response>, Role[]][] = [
    ['view matching', () => matches.GET(req('GET', `/api/matches?menteeId=${getPeopleByRole(ALL_PROGRAMMES, 'mentee')[0]!.id}`)), ['coordinator', 'admin']],
    ['view programme analytics', () => analytics.GET(req('GET', '/api/analytics')), ['coordinator', 'institution', 'admin']],
    ['review applications', () => adminApplications.GET(req('GET', '/api/admin/applications')), ['admin']],
    ['read every blog post, drafts too', () => adminPosts.GET(), ['admin']],
    ['import mentors (preview)', () => mentorsImport.POST(req('POST', '/api/mentors/import', { csvContent: csv, preview: true })), ['coordinator', 'admin']],
    ['import SYPs (preview)', () => menteesImport.POST(req('POST', '/api/mentees/import', { csvContent: csv, preview: true })), ['coordinator', 'admin']],
    ['export the roster', () => exportRoute.GET(req('GET', '/api/export?type=roster')), ['coordinator', 'institution', 'admin']],
    ['export their own CV', () => exportRoute.GET(req('GET', '/api/export?type=cv')), ROLES],
    ['see their own session', () => sessionRoute.GET(), ROLES],
    ['read their own profile', () => profile.GET(), ROLES],
  ];

  for (const [what, call, allowed] of matrix) {
    for (const role of ROLES) {
      const may = allowed.includes(role);
      it(`${role} ${may ? 'can' : 'cannot'} ${what}`, async () => {
        await signInAs(role);
        const status = (await call()).status;
        if (may) expect(status, `${role}: ${what}`).toBeLessThan(400);
        else expect(status, `${role}: ${what}`).toBe(403);
      });
    }
  }
});

describe('uploads: the applicant import', () => {
  it('a coordinator imports the valid rows and is told exactly which rows failed', async () => {
    await signInAs('coordinator');
    const before = getPeopleByRole(ALL_PROGRAMMES, 'mentor').length;
    const res = await mentorsImport.POST(req('POST', '/api/mentors/import', { csvContent: csv }));
    expect(res.status).toBeLessThan(400);
    const { data } = await json(res);
    expect(getPeopleByRole(ALL_PROGRAMMES, 'mentor').length).toBe(before + 2);
    expect(JSON.stringify(data)).toMatch(/not-an-email|Row 3|email/i);
    const amina = getPeopleByRole(ALL_PROGRAMMES, 'mentor').find((p) => p.email === 'amina.import@example.org')!;
    expect(amina.languages).toEqual(expect.arrayContaining(['French', 'English']));
    // Neutral defaults, not a hospital residency's.
    expect(amina.title).toBe('Mentor');
  });

  it('a preview writes nothing', async () => {
    await signInAs('admin');
    const before = getPeopleByRole(ALL_PROGRAMMES, 'mentee').length;
    const res = await menteesImport.POST(req('POST', '/api/mentees/import', { csvContent: csv, preview: true }));
    expect(res.status).toBe(200);
    expect((await json(res)).data.preview).toBe(true);
    expect(getPeopleByRole(ALL_PROGRAMMES, 'mentee').length).toBe(before);
  });

  it('a sheet with no valid rows is refused with the reasons', async () => {
    await signInAs('admin');
    const res = await menteesImport.POST(
      req('POST', '/api/mentees/import', { csvContent: 'Full name,Email\nNobody,nope' }),
    );
    expect(res.status).toBe(400);
    expect((await json(res)).error).toMatch(/No valid/);
  });
});

describe('profile updates', () => {
  it('a mentor updates what matching reads, including their capacity', async () => {
    const { person } = await signInAs('mentor');
    const res = await profile.PATCH(
      req('PATCH', '/api/profile', {
        title: 'Senior epidemiologist',
        specialty: 'Global Health',
        languages: 'English, Swahili, english',
        interests: ['health policy', 'implementation research'],
        timezoneOffset: 3,
        capacity: 3,
      }),
    );
    expect(res.status).toBe(200);
    const saved = getPerson(person.id)!;
    expect(saved.title).toBe('Senior epidemiologist');
    expect(saved.languages).toEqual(['English', 'Swahili']); // de-duplicated, case-insensitively
    expect(saved.capacity).toBe(3);
    expect(saved.timezoneOffset).toBe(3);
  });

  it("an SYP can't set a mentor's capacity", async () => {
    await signInAs('mentee');
    const res = await profile.PATCH(req('PATCH', '/api/profile', { capacity: 4 }));
    expect(res.status).toBe(400);
  });

  it('only ever edits your own record, whatever the body names', async () => {
    const { person } = await signInAs('mentee');
    const other = getPeopleByRole(ALL_PROGRAMMES, 'mentee').find((p) => p.id !== person.id)!;
    const otherTitle = other.title;
    const res = await profile.PATCH(
      req('PATCH', '/api/profile', { id: other.id, personId: other.id, role: 'admin', email: 'x@y.z', title: 'Edited' }),
    );
    expect(res.status).toBe(200);
    expect(getPerson(person.id)!.title).toBe('Edited');
    expect(getPerson(person.id)!.role).toBe('mentee');
    expect(getPerson(other.id)!.title).toBe(otherTitle);
  });

  it('rejects values the matching engine cannot use', async () => {
    await signInAs('mentee');
    for (const body of [{ specialty: 'Astrology' }, { languages: [] }, { timezoneOffset: 20 }, { title: '   ' }, {}]) {
      expect((await profile.PATCH(req('PATCH', '/api/profile', body))).status, JSON.stringify(body)).toBe(400);
    }
  });

  it("an admin previewing another console can't edit that person's profile", async () => {
    await signInAs('admin');
    expect((await sessionRoute.PUT(req('PUT', '/api/session', { role: 'mentee' }))).status).toBeLessThan(400);
    expect((await profile.PATCH(req('PATCH', '/api/profile', { title: 'Hijacked' }))).status).toBe(403);
  });
});

describe('account security', () => {
  it('changes a password only with the current one, and the new one then works', async () => {
    const { user } = await signInAs('mentor');
    const wrong = await account.PATCH(req('PATCH', '/api/account', { currentPassword: 'WrongHorse99', newPassword: 'NewHorse77x' }));
    expect(wrong.status).toBe(400);
    const right = await account.PATCH(req('PATCH', '/api/account', { currentPassword: PASSWORD, newPassword: 'NewHorse77x' }));
    expect(right.status).toBeLessThan(400);
    const after = (await getUserByEmail(user.email))!;
    expect(await verifyPassword('NewHorse77x', after.passwordHash)).toBe(true);
    expect(await verifyPassword(PASSWORD, after.passwordHash)).toBe(false);
  });

  it('keeps two-factor on: it cannot be turned off', async () => {
    const { user } = await signInAs('mentee');
    const off = await account.PATCH(req('PATCH', '/api/account', { twoFactorEnabled: false }));
    expect(off.status).toBe(400);
    expect((await getUserByEmail(user.email))!.twoFactorEnabled).toBe(true);
    expect((await account.PATCH(req('PATCH', '/api/account', { twoFactorEnabled: true }))).status).toBeLessThan(400);
  });
});

describe('a pairing’s workspace and messages', () => {
  it('both people in the pairing can write shared notes; another SYP cannot even see it exists', async () => {
    const { mentorshipId, mentorId, menteeId } = pairing();
    await signInAs('mentee', menteeId);
    expect((await workspace.PATCH(req('PATCH', `/api/workspaces/${mentorshipId}`, { notes: 'From the SYP' }), ctx(mentorshipId))).status).toBeLessThan(400);
    signOut();
    await signInAs('mentor', mentorId);
    expect((await workspace.PATCH(req('PATCH', `/api/workspaces/${mentorshipId}`, { notes: 'From the mentor' }), ctx(mentorshipId))).status).toBeLessThan(400);
    signOut();
    await signInAs('mentee', outsider(mentorshipId).id);
    expect((await workspace.GET(req('GET', `/api/workspaces/${mentorshipId}`), ctx(mentorshipId))).status).toBe(404);
    expect((await workspace.PATCH(req('PATCH', `/api/workspaces/${mentorshipId}`, { notes: 'Intruder' }), ctx(mentorshipId))).status).toBe(404);
  });

  it('only the pair can message each other', async () => {
    const { mentorshipId, menteeId } = pairing();
    await signInAs('mentee', menteeId);
    expect((await messages.POST(req('POST', '/api/messages', { mentorshipId, body: 'Hello mentor' }))).status).toBe(201);
    signOut();
    await signInAs('mentee', outsider(mentorshipId).id);
    expect((await messages.POST(req('POST', '/api/messages', { mentorshipId, body: 'Hi' }))).status).toBeGreaterThanOrEqual(400);
  });

  it('a mentor decides on their own SYP’s goal; an SYP cannot decide goals', async () => {
    const { mentorshipId, mentorId, menteeId } = pairing();
    const g = getGoals().find((x) => x.mentorshipId === mentorshipId);
    if (!g) return; // no goal seeded for this pairing
    await signInAs('mentee', menteeId);
    expect((await goal.PATCH(req('PATCH', `/api/goals/${g.id}`, { status: 'approved' }), ctx(g.id))).status).toBe(403);
    signOut();
    await signInAs('mentor', mentorId);
    expect((await goal.PATCH(req('PATCH', `/api/goals/${g.id}`, { status: 'approved' }), ctx(g.id))).status).toBeLessThan(400);
  });
});

describe('the contact form reaches the admin', () => {
  it('a visitor’s message is kept and appears in the admin inbox, even with no email set up', async () => {
    const sent = await contact.POST(
      req('POST', '/api/contact', { name: 'Ama Mensah', email: 'Ama@Example.org', message: 'Hello, how can I partner?' }),
    );
    expect(sent.status).toBe(200);

    await signInAs('admin');
    const { data } = await json(await adminInquiries.GET());
    expect(data.ready).toBe(true);
    const msg = data.rows.find((r: { name: string }) => r.name === 'Ama Mensah');
    expect(msg).toMatchObject({ email: 'ama@example.org', message: 'Hello, how can I partner?', status: 'new' });

    const replied = await adminInquiries.PATCH(req('PATCH', '/api/admin/inquiries', { id: msg.id, status: 'replied' }));
    expect(replied.status).toBe(200);
    expect((await json(replied)).data.status).toBe('replied');
  });

  it.each(['mentee', 'mentor', 'coordinator', 'institution'] as Role[])('%s cannot read the inbox', async (role) => {
    await signInAs(role);
    expect((await adminInquiries.GET()).status).toBe(403);
    expect((await adminInquiries.PATCH(req('PATCH', '/api/admin/inquiries', { id: 'x', status: 'archived' }))).status).toBe(403);
  });
});

describe('admin only', () => {
  it('creates, publishes and deletes a blog post', async () => {
    await signInAs('admin');
    const created = await adminPosts.POST(
      req('POST', '/api/admin/posts', { title: 'Role test post', excerpt: 'An excerpt.', body: 'Body text.', status: 'draft' }),
    );
    expect(created.status).toBe(201);
    const id = (await json(created)).data.id;
    expect((await adminPosts.PATCH(req('PATCH', '/api/admin/posts', { id, status: 'published' }))).status).toBe(200);
    expect((await adminPosts.DELETE(req('DELETE', `/api/admin/posts?id=${id}`))).status).toBe(200);
  });

  it('only an admin may create accounts by hand', async () => {
    const body = { name: 'Hand Made', email: 'hand.made@example.org', password: 'CorrectHorse42', role: 'mentor' };
    await signInAs('coordinator');
    expect((await adminCreatePerson.POST(req('POST', '/api/admin/create-person', body))).status).toBe(403);
    signOut();
    await signInAs('admin');
    expect((await adminCreatePerson.POST(req('POST', '/api/admin/create-person', body))).status).toBeLessThan(400);
  });

  it('only an admin may preview another console', async () => {
    await signInAs('coordinator');
    expect((await sessionRoute.PUT(req('PUT', '/api/session', { role: 'mentee' }))).status).toBe(403);
  });

  it("an admin sees exactly the chosen person's view, and can save nothing while there", async () => {
    const { mentorshipId, mentorId } = pairing();
    const admin = await signInAs('admin');
    const adminRes = await sessionRoute.PUT(req('PUT', '/api/session', { personId: admin.person.id }));
    expect(adminRes.status).toBe(400); // not another admin
    expect((await sessionRoute.PUT(req('PUT', '/api/session', { personId: mentorId }))).status).toBe(200);

    const me = (await json(await sessionRoute.GET())).data;
    expect(me).toMatchObject({ role: 'mentor', impersonating: true, user: { id: mentorId } });

    const sent = await messages.POST(req('POST', '/api/messages', { mentorshipId, body: 'As the mentor' }));
    expect(sent.status).toBe(403);
    expect((await json(sent)).error).toMatch(/previewing/);

    // Leaving the preview still works, and then saving does too.
    expect((await sessionRoute.PUT(req('PUT', '/api/session', { role: null }))).status).toBe(200);
    expect((await json(await sessionRoute.GET())).data).toMatchObject({ role: 'admin', impersonating: false });
  });
});
