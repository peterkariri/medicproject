import { beforeEach, describe, expect, it } from 'vitest';
import {
  __resetStore,
  approveMatch,
  createPerson,
  getCurrentMentorshipsForMentee,
  getCurrentMentorshipsForMentor,
  getMentorshipsForMentor,
  getMentorships,
  getPeople,
  getPeopleByRole,
  getPrimaryMentorship,
  ALL_PROGRAMMES,
} from '@/lib/db';
import { closeCohort, cohortOverview, createCohort, setActiveCohort, tagUntagged } from '@/lib/cohort-admin';
import { normaliseCohortLabel } from '@/lib/cohorts';
import { store } from '@/lib/data/store';
import { DEMO_PROGRAMME_ID } from '@/lib/seed';

/**
 * Cohort years keep every intake: a new year is tagged and made current,
 * the old one drops out of the rosters but stays in the database.
 */

beforeEach(() => {
  __resetStore();
});

const count = (role: 'mentor' | 'mentee') => getPeopleByRole(ALL_PROGRAMMES, role).length;

describe('cohort years', () => {
  it('changes nothing until a cohort is made current', async () => {
    const before = { mentors: count('mentor'), mentees: count('mentee'), pairs: getMentorships(ALL_PROGRAMMES).length };
    expect((await createCohort('2026')).ok).toBe(true);
    expect(count('mentor')).toBe(before.mentors);
    expect(count('mentee')).toBe(before.mentees);
    expect(getMentorships(ALL_PROGRAMMES).length).toBe(before.pairs);
  });

  it('files the untagged under a year, then shows only the current year without deleting anyone', async () => {
    const mentors = count('mentor');
    const pairs = getMentorships(ALL_PROGRAMMES).length;
    const total = store.people.length;

    await createCohort('2026');
    expect((await tagUntagged('2026')).ok).toBe(true);
    expect(cohortOverview().untagged).toEqual({ mentors: 0, mentees: 0, pairings: 0 });

    await createCohort('2027');
    await setActiveCohort('2027');

    // The 2027 rosters start empty…
    expect(count('mentor')).toBe(0);
    expect(count('mentee')).toBe(0);
    expect(getMentorships(ALL_PROGRAMMES)).toHaveLength(0);
    // …staff stay visible…
    expect(getPeople(ALL_PROGRAMMES).some((p) => p.role === 'coordinator')).toBe(true);
    // …and 2026 is all still there.
    expect(store.people.length).toBe(total);
    const y2026 = cohortOverview().cohorts.find((c) => c.label === '2026')!;
    expect(y2026.mentors).toBe(mentors);
    expect(y2026.pairings).toBe(pairs);

    // A new 2027 mentor shows up.
    await createPerson({ name: 'New Mentor', role: 'mentor', programmeId: DEMO_PROGRAMME_ID, email: 'n@x.org', cohorts: ['2027'] });
    expect(count('mentor')).toBe(1);

    // Showing every year again restores the old view.
    await setActiveCohort(null);
    expect(count('mentor')).toBe(mentors + 1);
  });

  it('pairs within the year: an old pairing neither blocks the SYP nor fills the mentor', async () => {
    await createCohort('2026');
    await tagUntagged('2026');
    await createCohort('2027');
    await setActiveCohort('2027');

    // A mentor and SYP from 2026 who both return in 2027.
    const pair2026 = store.mentorships.find((m) => m.status === 'active')!;
    const mentor = store.people.find((p) => p.id === pair2026.mentorId)!;
    const mentee = store.people.find((p) => p.id === pair2026.menteeId)!;
    mentor.capacity = 1;
    mentor.cohorts = ['2026', '2027'];
    mentee.cohorts = ['2026', '2027'];
    // Fill the mentor's 2026 capacity entirely.
    store.mentorships
      .filter((m) => m.mentorId === mentor.id && m.id !== pair2026.id)
      .forEach((m) => (m.status = 'completed'));

    const result = await approveMatch(mentee.id, mentor.id, 80, { decidedBy: 'test' });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.mentorship.cohort).toBe('2027');
    // The 2026 pairing is untouched.
    expect(store.mentorships.find((m) => m.id === pair2026.id)!.status).toBe('active');
  });

  it('closes a year by completing its pairings, keeping them', async () => {
    await createCohort('2026');
    await tagUntagged('2026');
    const active = cohortOverview().cohorts[0]!.activePairings;
    expect(active).toBeGreaterThan(0);
    const pairs = store.mentorships.length;

    expect((await closeCohort('2026')).ok).toBe(true);
    expect(cohortOverview().cohorts[0]!.activePairings).toBe(0);
    expect(store.mentorships.length).toBe(pairs);
  });

  it('refuses duplicate, empty and reserved names', async () => {
    expect((await createCohort('2027')).ok).toBe(true);
    expect((await createCohort(' 2027 ')).ok).toBe(false);
    expect(normaliseCohortLabel('')).toBeNull();
    expect(normaliseCohortLabel('__all')).toBeNull();
    expect(normaliseCohortLabel('<script>')).toBeNull();
    expect(normaliseCohortLabel('2026–27')).toBe('2026–27');
  });
});

describe('importing into a cohort', () => {
  it('tags new people with the year and adds it to a returning mentor instead of duplicating them', async () => {
    const { importApplicants } = await import('@/lib/data/import-applicants');
    await createCohort('2026');
    await tagUntagged('2026');
    await createCohort('2027');

    const returning = store.people.find((p) => p.role === 'mentor' && p.programmeId === DEMO_PROGRAMME_ID)!;
    const admin = store.people.find((p) => p.role === 'admin') ?? returning;
    const auth = {
      account: { id: 'u-admin' },
      user: { ...admin, programmeId: DEMO_PROGRAMME_ID },
    } as unknown as Parameters<typeof importApplicants>[1];
    const before = store.people.length;

    const csv = `name,email\n${returning.name},${returning.email.toUpperCase()}\nBrand New,brand.new@example.org\n`;
    const res = await importApplicants(
      new Request('https://ghmp.test/api/mentors/import', {
        method: 'POST',
        body: JSON.stringify({ csvContent: csv, cohort: '2027' }),
      }),
      auth,
      'mentor',
    );
    const { data } = (await res.json()) as { data: { importedCount: number; returningCount: number; cohort: string } };

    expect(data).toMatchObject({ cohort: '2027', importedCount: 1, returningCount: 1 });
    expect(store.people.length).toBe(before + 1);
    expect(returning.cohorts).toEqual(['2026', '2027']);
    expect(store.people.find((p) => p.email === 'brand.new@example.org')!.cohorts).toEqual(['2027']);
  });

  it("moves a returning SYP's login to their new mentor record instead of sending a claim link that would fail", async () => {
    const { importApplicants } = await import('@/lib/data/import-applicants');
    const { createUser, getUserByEmail } = await import('@/lib/auth/store');
    await createCohort('2026');
    await createCohort('2027');
    const syp = await createPerson({
      name: 'Former SYP', role: 'mentee', programmeId: DEMO_PROGRAMME_ID, email: 'former.syp@example.org', cohorts: ['2026'],
    });
    await createUser({ email: 'former.syp@example.org', name: syp.name, role: 'mentee', personId: syp.id, password: 'CorrectHorse42', preVerified: true });
    const admin = store.people.find((p) => p.role === 'admin')!;
    const auth = { account: { id: 'u-admin' }, user: { ...admin, programmeId: DEMO_PROGRAMME_ID } } as unknown as Parameters<
      typeof importApplicants
    >[1];

    const res = await importApplicants(
      new Request('https://ghmp.test/api/mentors/import', {
        method: 'POST',
        body: JSON.stringify({ csvContent: 'name,email\nFormer SYP,former.syp@example.org\n', cohort: '2027' }),
      }),
      auth,
      'mentor',
    );
    const { data } = (await res.json()) as { data: { importedCount: number; loginsMoved: unknown[]; invites: { hasLogin?: boolean }[] } };
    const asMentor = store.people.find((p) => p.role === 'mentor' && p.email === 'former.syp@example.org')!;
    expect(data.importedCount).toBe(1);
    expect(data.loginsMoved).toEqual([{ name: 'Former SYP', email: 'former.syp@example.org' }]);
    expect(data.invites).toEqual([expect.objectContaining({ hasLogin: true })]);
    expect(await getUserByEmail('former.syp@example.org')).toMatchObject({ role: 'mentor', personId: asMentor.id });
  });

  it('refuses a cohort that does not exist', async () => {
    const { importApplicants } = await import('@/lib/data/import-applicants');
    const auth = { account: { id: 'u' }, user: store.people[0] } as unknown as Parameters<typeof importApplicants>[1];
    const res = await importApplicants(
      new Request('https://ghmp.test/x', { method: 'POST', body: JSON.stringify({ csvContent: 'name,email\nA,a@b.org', cohort: '2099' }) }),
      auth,
      'mentor',
    );
    expect(res.status).toBe(400);
  });
});

describe("this year's pairings", () => {
  it('lists a returning mentor\'s 2027 SYPs only, though last year\'s pairing is still active on record', async () => {
    await createCohort('2026');
    await tagUntagged('2026');
    await createCohort('2027');
    await setActiveCohort('2027');

    const lastYear = store.mentorships.find((m) => m.status === 'active')!;
    const mentor = store.people.find((p) => p.id === lastYear.mentorId)!;
    const oldSyp = store.people.find((p) => p.id === lastYear.menteeId)!;
    mentor.cohorts = [...(mentor.cohorts ?? []), '2027'];
    const newSyp = await createPerson({
      name: 'New SYP', role: 'mentee', programmeId: mentor.programmeId, email: 'new-syp@x.org', cohorts: ['2027'], category: mentor.category,
    });
    mentor.capacity = 20;
    const made = await approveMatch(newSyp.id, mentor.id, 80, { decidedBy: mentor.id });
    expect(made.ok).toBe(true);

    // Still active on record…
    expect(getMentorshipsForMentor(mentor.id).some((m) => m.id === lastYear.id)).toBe(true);
    // …but the dashboard and meeting space list 2027 only.
    expect(getCurrentMentorshipsForMentor(mentor.id).map((m) => m.menteeId)).toEqual([newSyp.id]);
    expect(getCurrentMentorshipsForMentee(oldSyp.id)).toEqual([]);
    expect(getPrimaryMentorship(oldSyp.id)).toBeUndefined();
    expect(getPrimaryMentorship(newSyp.id)?.mentorId).toBe(mentor.id);
    // Staff see the same year.
    expect(getMentorships(ALL_PROGRAMMES).every((m) => m.cohort === '2027' || store.people.find((p) => p.id === m.menteeId)?.cohorts?.at(-1) === '2027')).toBe(true);
  });
});
