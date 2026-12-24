import { beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * Matched groups from a spreadsheet (the WMW team's own pairing), loaded
 * through the real route: found-by-email people, pairs kept as the sheet has
 * them, a preview that writes nothing, and a second upload that changes nothing.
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

import * as adminCohorts from '@/app/api/admin/cohorts/route';
import * as groupsRoute from '@/app/api/admin/groups/route';
import { SESSION_COOKIE, sessionCookieValue } from '@/lib/auth/session';
import { __resetAuthStore, createSession, createUser, getUserByEmail } from '@/lib/auth/store';
import { __resetRateLimits } from '@/lib/auth/rate-limit';
import { mentorshipCohort } from '@/lib/cohorts';
import { store } from '@/lib/data/store';
import { __resetStore, approveMatch, createPerson } from '@/lib/db';
import { groupRows, parseGroupRows } from '@/lib/data/import-groups';
import type { MatchDecision } from '@/lib/types';

const req = (body: unknown) =>
  new Request('https://ghmp.test/api/admin/groups', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
const call = async (body: unknown) => {
  const res = await groupsRoute.POST(req(body));
  return { status: res.status, ...((await res.json()) as { data?: any; error?: string }) };
};

const HEAD = ['Group', 'Role', 'Row in form', 'Name', 'Primary email address', 'Assigned PF', 'Country', 'Current position',
  'Experience', 'Top topics (mentor) / Shared topic (mentee)', 'Why this match: background and aims',
  'Goals the mentor can help with', 'Match score (0-10)', 'Type'];
const row = (g: number, role: string, name: string, email: string, extra: Partial<Record<string, unknown>> = {}) =>
  Object.fromEntries(
    HEAD.map((h) => [
      h,
      ({
        Group: g,
        Role: role,
        Name: name,
        'Primary email address': email,
        'Assigned PF': 'Maria',
        Country: 'Kenya',
        'Current position': role === 'Mentee' ? 'Clinical Officer' : 'Professor',
        Experience: '2 - 3 years',
        'Top topics (mentor) / Shared topic (mentee)': 'Research; HIV/AIDS',
        'Why this match: background and aims': role === 'Mentee' ? 'Shared: research' : null,
        'Match score (0-10)': role === 'Mentee' ? 9 : 8.5,
        Type: null,
        ...extra,
      } as Record<string, unknown>)[h] ?? null,
    ]),
  );

let programme = '';

beforeEach(async () => {
  jar.clear();
  __resetStore();
  __resetAuthStore();
  __resetRateLimits();
  const person = store.people.find((p) => p.role === 'admin')!;
  programme = person.programmeId;
  const user = await createUser({
    email: `admin-groups-${Date.now()}@example.org`,
    name: person.name,
    role: 'admin',
    personId: person.id,
    password: 'CorrectHorse42',
    preVerified: true,
  });
  jar.set(SESSION_COOKIE, sessionCookieValue(await createSession(user.id, 'vitest')));
  for (const action of ['create', 'activate']) {
    await adminCohorts.POST(
      new Request('https://ghmp.test/api/admin/cohorts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, label: '2027' }),
      }),
    );
  }
});

const mentor = (name: string, email: string, capacity = 4) =>
  createPerson({ name, role: 'mentor', programmeId: programme, email, capacity, cohorts: ['2027'], category: 'wmw' });
const pairsIn2027 = () => store.mentorships.filter((m) => mentorshipCohort(m) === '2027' && m.status === 'active');

describe('reading the groups sheet', () => {
  it('needs the four key columns', () => {
    expect(parseGroupRows([{ Name: 'A', Email: 'a@x.org' }]).missing).toEqual(['group', 'role']);
  });

  it('refuses a group with two mentors, a mentee in two groups, and a bad email', () => {
    const { rows, errors } = parseGroupRows([
      row(1, 'Mentor', 'M1', 'm1@x.org'),
      row(1, 'Mentor', 'M2', 'm2@x.org'),
      row(1, 'Mentee', 'S1', 's1@x.org'),
      row(2, 'Mentor', 'M3', 'm3@x.org'),
      row(2, 'Mentee', 'S2', 's2@x.org'),
      row(3, 'Mentor', 'M4', 'm4@x.org'),
      row(3, 'Mentee', 'S2 again', 'S2@x.org'),
      row(3, 'Mentee', 'Bad', 'not-an-email'),
    ]);
    expect(errors).toEqual([{ line: 9, error: '"not-an-email" is not an email address' }]);
    const grouped = groupRows(rows);
    expect(grouped.groups.map((g) => g.group)).toEqual(['2']);
    expect(grouped.errors.map((e) => e.error)).toEqual([
      'Group 1 has 2 mentors; it needs exactly one',
      'S2 again (s2@x.org) is in group 2 and group 3',
    ]);
  });
});

describe('POST /api/admin/groups', () => {
  it('previews without writing, then loads the groups as the sheet has them', async () => {
    const thobeka = await mentor('Thobeka Nkomo', 'Thobeka.Nkomo@wits.ac.za');
    const roopa = await mentor('Roopa Singhvi', 'rooparawat84@gmail.com', 2);
    const other = await mentor('Other Mentor', 'other@x.org');
    await createPerson({ name: 'Maria Otieno', role: 'coordinator', programmeId: programme, email: 'maria@x.org' });
    // An SYP the platform already paired with someone else this year.
    const betty = await createPerson({
      name: 'Bethelhem Ayenew', role: 'mentee', programmeId: programme, email: 'bettyayenew4@gmail.com', cohorts: ['2027'], category: 'wmw',
    });
    expect((await approveMatch(betty.id, other.id, 50, { decidedBy: 'engine' })).ok).toBe(true);

    const rows = [
      row(1, 'Mentor', 'Thobeka Nkomo', 'thobeka.nkomo@wits.ac.za'),
      row(1, 'Mentee', 'Susan Mutua', 'nyamburamutua@gmail.com', { Type: 'Senior mentee' }),
      row(1, 'Mentee', 'Yasmin Ali', 'Aliyasminnasser@gmail.com'),
      row(1, 'Mentee', 'Vanesa Mutirikidi', 'vanesamutirikidi@gmail.com'),
      row(2, 'Mentor', 'Roopa Singhvi', 'rooparawat84@gmail.com'),
      row(2, 'Mentee', 'Bethelhem Ayenew Wolelaw', 'bettyayenew4@gmail.com'),
      row(2, 'Mentee', 'Patricia Quaw', 'Patriciaprabaquaw@gmail.com'),
      row(2, 'Mentee', 'Love Gadima', 'lovegadima@gmail.com'),
      // An email that belongs to a mentor, listed as a mentee.
      row(2, 'Mentee', 'Wrong Role', 'other@x.org'),
    ];
    const people = store.people.length;
    const pairs = store.mentorships.length;

    const preview = await call({ rows, cohort: '2027', category: 'wmw', preview: true });
    expect(preview.status).toBe(200);
    expect(preview.data).toMatchObject({
      preview: true,
      groups: 2,
      mentors: { existing: 2, created: 0 },
      mentees: { existing: 1, created: 5 },
      paired: 6,
      moved: [{ name: 'Bethelhem Ayenew', from: 'Other Mentor', to: 'Roopa Singhvi' }],
      capacityRaised: [{ name: 'Roopa Singhvi', from: 2, to: 4 }],
      pfs: [{ name: 'Maria', coordinator: 'Maria Otieno' }],
    });
    expect(preview.data.conflicts).toHaveLength(1);
    expect(store.people.length).toBe(people);
    expect(store.mentorships.length).toBe(pairs);
    expect(roopa.capacity).toBe(2);

    const done = await call({ rows, cohort: '2027', category: 'wmw' });
    expect(done.status).toBe(200);
    expect(done.data).toMatchObject({ paired: 6, failed: [], mentees: { existing: 1, created: 5 } });

    // Nobody duplicated; the mentors kept their records.
    expect(store.people.filter((p) => p.email.toLowerCase() === 'thobeka.nkomo@wits.ac.za')).toHaveLength(1);
    expect(store.people.length).toBe(people + 5);

    const groupOf = (mentorId: string) =>
      pairsIn2027()
        .filter((m) => m.mentorId === mentorId)
        .map((m) => store.people.find((p) => p.id === m.menteeId)!.email)
        .sort();
    expect(groupOf(thobeka.id)).toEqual(['aliyasminnasser@gmail.com', 'nyamburamutua@gmail.com', 'vanesamutirikidi@gmail.com']);
    expect(groupOf(roopa.id)).toEqual(['bettyayenew4@gmail.com', 'lovegadima@gmail.com', 'patriciaprabaquaw@gmail.com']);
    expect(groupOf(other.id)).toEqual([]);
    expect(roopa.capacity).toBe(4);

    // New SYPs carry the sheet's details, the year, the form and the PF.
    const susan = store.people.find((p) => p.email === 'nyamburamutua@gmail.com')!;
    const maria = store.people.find((p) => p.name === 'Maria Otieno')!;
    expect(susan).toMatchObject({
      role: 'mentee', title: 'Clinical Officer', location: 'Kenya', cohorts: ['2027'], category: 'wmw', assignedCoordinatorId: maria.id,
    });
    // The pairing records who decided it and why.
    const decision = store.approvedMatches.find((d) => d.menteeId === susan.id)! as unknown as MatchDecision;
    // decidedBy is a person (the database links it to people), not a login account.
    expect(decision).toMatchObject({ mentorId: thobeka.id, score: 90, decidedBy: store.people.find((p) => p.role === 'admin')!.id });
    expect(decision.overrideReason).toContain('Matched by the WMW team (PF Maria)');
    expect(decision.overrideReason).toContain('Senior mentee');
    // Every pair has a workspace to meet in.
    for (const m of pairsIn2027()) expect(store.workspaces.some((w) => w.mentorshipId === m.id)).toBe(true);

    // Uploading the same file again changes nothing.
    const again = await call({ rows, cohort: '2027', category: 'wmw' });
    expect(again.data).toMatchObject({ paired: 0, alreadyPaired: 6, moved: [], mentees: { existing: 6, created: 0 } });
    expect(store.people.length).toBe(people + 5);
  });

  it('uses the record with a login, and takes in people saved without a programme', async () => {
    const withLogin = await mentor('Mercy Barka', 'mercybarka@gmail.com');
    withLogin.cohorts = ['2026'];
    await createUser({
      email: 'mercybarka@gmail.com', name: 'Mercy Barka', role: 'mentor', personId: withLogin.id, password: 'CorrectHorse42', preVerified: true,
    });
    const duplicate = await mentor('Dr Mercy Barka', 'mercybarka@gmail.com');
    // Added by an admin who has no programme.
    const orphan = await createPerson({
      name: 'Susan Mutua', role: 'mentee', programmeId: '', email: 'nyamburamutua@gmail.com', cohorts: ['2027'], category: 'wmw',
    });
    const rows = [row(1, 'Mentor', 'Dr Mercy Barka', 'mercybarka@gmail.com'), row(1, 'Mentee', 'Susan Mutua', 'nyamburamutua@gmail.com')];

    const done = await call({ rows, cohort: '2027', category: 'wmw' });
    expect(done.data).toMatchObject({
      paired: 1,
      failed: [],
      mentees: { existing: 1, created: 0 },
      programmeFixed: ['Susan Mutua'],
      duplicates: [{ email: 'mercybarka@gmail.com', used: `Mercy Barka (${withLogin.id}, has a login)`, others: [`Dr Mercy Barka (${duplicate.id})`] }],
    });
    expect(orphan.programmeId).toBe(programme);
    expect(withLogin.cohorts).toEqual(['2026', '2027']);
    expect(pairsIn2027().find((m) => m.menteeId === orphan.id)?.mentorId).toBe(withLogin.id);
  });

  it("gives last year's SYP who mentors this year a mentor record, and pairs their group", async () => {
    const chloe = await createPerson({
      name: 'Chloe Guinaudie', role: 'mentee', programmeId: programme, email: 'chloe.guinaudie@gmail.com', cohorts: ['2026'], category: 'wmw',
    });
    const rows = [row(1, 'Mentor', 'Chloe Guinaudie', 'chloe.guinaudie@gmail.com'), row(1, 'Mentee', 'New SYP', 'new.syp@x.org')];
    const done = await call({ rows, cohort: '2027', category: 'wmw' });
    expect(done.data).toMatchObject({ conflicts: [], paired: 1, mentors: { existing: 0, created: 1 } });
    const asMentor = store.people.find((p) => p.role === 'mentor' && p.email === 'chloe.guinaudie@gmail.com')!;
    expect(asMentor.id).not.toBe(chloe.id);
    expect(pairsIn2027().filter((m) => m.mentorId === asMentor.id)).toHaveLength(1);
  });

  it("moves last year's SYP's login to their new mentor record, so they sign in as a mentor", async () => {
    const soumya = await createPerson({
      name: 'Soumya Chippagiri', role: 'mentee', programmeId: programme, email: 'drsoumya@x.org', cohorts: ['2026'], category: 'wmw',
    });
    await createUser({ email: 'drsoumya@x.org', name: soumya.name, role: 'mentee', personId: soumya.id, password: 'CorrectHorse42', preVerified: true });
    const rows = [row(1, 'Mentor', 'Soumya Chippagiri', 'drsoumya@x.org'), row(1, 'Mentee', 'New SYP', 'new.syp2@x.org')];

    const preview = await call({ rows, cohort: '2027', category: 'wmw', preview: true });
    expect(preview.data.loginsMoved).toEqual([]);
    expect((await getUserByEmail('drsoumya@x.org'))!.personId).toBe(soumya.id);

    const done = await call({ rows, cohort: '2027', category: 'wmw' });
    const asMentor = store.people.find((p) => p.role === 'mentor' && p.email === 'drsoumya@x.org')!;
    expect(done.data.loginsMoved).toEqual([{ name: 'Soumya Chippagiri', email: 'drsoumya@x.org', from: 'SYP', to: 'mentor' }]);
    expect(await getUserByEmail('drsoumya@x.org')).toMatchObject({ role: 'mentor', personId: asMentor.id });

    // A second upload finds the login already there and changes nothing.
    const again = await call({ rows, cohort: '2027', category: 'wmw' });
    expect(again.data.loginsMoved).toEqual([]);
  });

  it("leaves a login alone when its record is in this year too, or belongs to staff", async () => {
    const pf = await createPerson({ name: 'Leah PF', role: 'coordinator', programmeId: programme, email: 'leah.pf@x.org' });
    await createUser({ email: 'leah.pf@x.org', name: pf.name, role: 'coordinator', personId: pf.id, password: 'CorrectHorse42', preVerified: true });
    const syp = await createPerson({
      name: 'This Year SYP', role: 'mentee', programmeId: programme, email: 'thisyear@x.org', cohorts: ['2027'], category: 'wmw',
    });
    await createUser({ email: 'thisyear@x.org', name: syp.name, role: 'mentee', personId: syp.id, password: 'CorrectHorse42', preVerified: true });
    const rows = [
      row(1, 'Mentor', 'Leah PF', 'leah.pf@x.org'),
      row(1, 'Mentee', 'New SYP', 'new.syp3@x.org'),
      row(2, 'Mentor', 'This Year SYP', 'thisyear@x.org'),
      row(2, 'Mentee', 'Another SYP', 'new.syp4@x.org'),
    ];
    const done = await call({ rows, cohort: '2027', category: 'wmw' });
    expect(done.data.loginsMoved).toEqual([]);
    expect(await getUserByEmail('leah.pf@x.org')).toMatchObject({ role: 'coordinator', personId: pf.id });
    expect(await getUserByEmail('thisyear@x.org')).toMatchObject({ role: 'mentee', personId: syp.id });
  });

  it('needs an admin, a real year and the key columns', async () => {
    expect((await call({ rows: [row(1, 'Mentor', 'A', 'a@x.org')], cohort: '1999', category: 'wmw' })).status).toBe(400);
    const noCols = await call({ rows: [{ Name: 'A' }], cohort: '2027', category: 'wmw' });
    expect(noCols.error).toContain('group, role, email');
    jar.clear();
    expect((await call({ rows: [], cohort: '2027', category: 'wmw' })).status).toBe(401);
  });
});
