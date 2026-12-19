import { beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * The new year, end to end, through the real route handlers: the admin
 * files last year's people under 2026, makes 2027 current, edits the
 * calendar, imports the 2027 mentors and SYPs (some returning), and runs
 * batch matching. Then: did it run without errors, and was it fair?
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
import * as adminSettings from '@/app/api/admin/settings/route';
import * as batch from '@/app/api/matching/batch/route';
import * as matches from '@/app/api/matches/route';
import * as menteesImport from '@/app/api/mentees/import/route';
import * as mentorsImport from '@/app/api/mentors/import/route';
import { SESSION_COOKIE, sessionCookieValue } from '@/lib/auth/session';
import { __resetAuthStore, createSession, createUser } from '@/lib/auth/store';
import { __resetRateLimits } from '@/lib/auth/rate-limit';
import { COHORT, DEFAULT_SETTINGS, applySettings } from '@/lib/calendar';
import { mentorshipCohort } from '@/lib/cohorts';
import { store } from '@/lib/data/store';
import { ALL_PROGRAMMES, __resetStore, createPerson, getPeopleByRole } from '@/lib/db';
import { auditByAttribute } from '@/lib/fairness';
import { rankMentors, scoreMatch } from '@/lib/matching';
import type { Person } from '@/lib/types';

const req = (method: string, path: string, body?: unknown) =>
  new Request(`https://ghmp.test${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const json = async (res: Response) => (await res.json()) as { data?: any; error?: string };

async function signInAsAdmin() {
  const person = store.people.find((p) => p.role === 'admin')!;
  const user = await createUser({
    email: `admin-2027-${Date.now()}@example.org`,
    name: person.name,
    role: 'admin',
    personId: person.id,
    password: 'CorrectHorse42',
    preVerified: true,
  });
  jar.set(SESSION_COOKIE, sessionCookieValue(await createSession(user.id, 'vitest')));
  return person;
}

const COUNTRIES = ['Kenya', 'Nigeria', 'India', 'Brazil'];

beforeEach(async () => {
  jar.clear();
  __resetStore();
  __resetAuthStore();
  __resetRateLimits();
  applySettings(DEFAULT_SETTINGS);
});

async function newYear() {
  const admin = await signInAsAdmin();
  const programme = admin.programmeId;
  const post = (action: string, label: string | null) =>
    adminCohorts.POST(req('POST', '/api/admin/cohorts', { action, label }));

  // 1. Last year filed under 2026, 2027 made current.
  expect((await post('create', '2026')).status).toBe(200);
  expect((await post('tag', '2026')).status).toBe(200);
  expect((await post('create', '2027')).status).toBe(200);
  expect((await post('activate', '2027')).status).toBe(200);

  // 2. The calendar edited for the new year.
  const calendar = { ...DEFAULT_SETTINGS.calendar, label: '2027–28', starts: '2027-12-26', ends: '2028-06-25' };
  const saved = await adminSettings.PUT(req('PUT', '/api/admin/settings', { part: 'calendar', value: calendar }));
  expect(saved.status).toBe(200);
  expect(COHORT.label).toBe('2027–28');

  // Returning: a 2026 mentor and two 2026 SYPs who still have active 2026 pairings.
  const lastYearPairs = store.mentorships.filter((m) => m.status === 'active' && m.programmeId === programme);
  const returningMentor = store.people.find((p) => p.id === lastYearPairs[0]!.mentorId)!;
  const returningSyps = lastYearPairs.slice(1, 3).map((m) => store.people.find((p) => p.id === m.menteeId)!);

  // 3. The 2027 import: ten mentors with identical profiles (so only fairness
  // decides between them), plus the returning one; 26 SYPs from four countries.
  const mentorRows = [
    ...Array.from({ length: 10 }, (_, i) => `Mentor ${i + 1},mentor${i + 1}@example.org,Global Health,Kenya,3,Malaria;Health Systems,English`),
    `${returningMentor.name},${returningMentor.email},Global Health,Kenya,3,Malaria;Health Systems,English`,
  ];
  const mentorCsv = `name,email,specialty,country,capacity,interests,languages\n${mentorRows.join('\n')}\n`;
  const m = await mentorsImport.POST(req('POST', '/api/mentors/import', { csvContent: mentorCsv, cohort: '2027' }));
  expect(m.status).toBe(200);
  expect((await json(m)).data).toMatchObject({ importedCount: 10, returningCount: 1, cohort: '2027' });

  const sypRows = [
    ...Array.from(
      { length: 24 },
      (_, i) => `SYP ${i + 1},syp${i + 1}@example.org,Global Health,${COUNTRIES[i % 4]},Malaria;Health Systems,English`,
    ),
    ...returningSyps.map((p) => `${p.name},${p.email},Global Health,Kenya,Malaria,English`),
  ];
  const sypCsv = `name,email,specialty,country,interests,languages\n${sypRows.join('\n')}\n`;
  const s = await menteesImport.POST(req('POST', '/api/mentees/import', { csvContent: sypCsv, cohort: '2027' }));
  expect(s.status).toBe(200);
  expect((await json(s)).data).toMatchObject({ importedCount: 24, returningCount: 2 });

  return { programme, returningMentor, returningSyps, lastYearPairs };
}

describe('matching the 2027 cohort', () => {
  it('runs without errors and pairs every SYP inside 2027, within capacity', async () => {
    const { returningSyps, lastYearPairs } = await newYear();
    const pairsBefore = store.mentorships.length;

    const res = await batch.POST(req('POST', '/api/matching/batch'));
    expect(res.status).toBe(200);
    const { data } = await json(res);

    // 26 SYPs, 11 mentors × 3 slots = 33: everyone is paired.
    expect(data.matchedCount).toBe(26);
    expect(data.remainingUnpaired).toBe(0);

    const made = store.mentorships.slice(pairsBefore);
    expect(made).toHaveLength(26);
    const byId = new Map(store.people.map((p) => [p.id, p]));
    for (const pair of made) {
      expect(pair.cohort).toBe('2027');
      expect(byId.get(pair.mentorId)!.cohorts).toContain('2027');
      expect(byId.get(pair.menteeId)!.cohorts).toContain('2027');
    }

    // No mentor over capacity this year.
    const load = new Map<string, number>();
    for (const pair of made) load.set(pair.mentorId, (load.get(pair.mentorId) ?? 0) + 1);
    for (const [mentorId, n] of load) expect(n).toBeLessThanOrEqual(byId.get(mentorId)!.capacity ?? 4);

    // Returning SYPs are matched again, and last year's pairings are untouched.
    for (const syp of returningSyps) expect(made.some((p) => p.menteeId === syp.id)).toBe(true);
    for (const pair of lastYearPairs) {
      expect(pair.status).toBe('active');
      expect(mentorshipCohort(pair)).toBe('2026');
    }

    // Running it again finds nobody left to pair, rather than doubling up.
    const again = await json(await batch.POST(req('POST', '/api/matching/batch')));
    expect(again.data.matchedCount).toBe(0);
  });

  it('spreads SYPs evenly across equally good mentors instead of filling the first one listed', async () => {
    await newYear();
    const pairsBefore = store.mentorships.length;
    await batch.POST(req('POST', '/api/matching/batch'));

    const made = store.mentorships.slice(pairsBefore);
    const load = new Map<string, number>();
    for (const pair of made) load.set(pair.mentorId, (load.get(pair.mentorId) ?? 0) + 1);
    // The ten new mentors have identical profiles, so nothing but fairness decides between them.
    const identical = getPeopleByRole(ALL_PROGRAMMES, 'mentor').filter((m) => /^mentor\d+@example\.org$/.test(m.email));
    expect(identical).toHaveLength(10);
    const loads = identical.map((m) => load.get(m.id) ?? 0);
    expect(Math.max(...loads) - Math.min(...loads)).toBeLessThanOrEqual(1);
    expect(Math.min(...loads)).toBeGreaterThan(0);
  });

  it('gives SYPs from every country the same scores and the same outcome', async () => {
    await newYear();
    const mentees = getPeopleByRole(ALL_PROGRAMMES, 'mentee').filter((p) => p.email.startsWith('syp'));
    const mentors = getPeopleByRole(ALL_PROGRAMMES, 'mentor');
    const pairs2027 = store.mentorships.filter((m) => mentorshipCohort(m) === '2027');

    const report = auditByAttribute(mentees, mentors, pairs2027, (p) => p.location, { attribute: 'country' });
    expect(report.groups.map((g) => g.group).sort()).toEqual([...COUNTRIES].sort());
    expect(report.disparateImpact!.passesFourFifths).toBe(true);
    expect(report.meanScoreGap).toBe(0);

    // Where someone lives carries no weight: moving an SYP changes nothing.
    const syp = mentees[0]!;
    const elsewhere: Person = { ...syp, location: 'Peru', timezoneOffset: -5 };
    for (const mentor of mentors) {
      expect(scoreMatch(elsewhere, mentor, pairs2027).score).toBe(scoreMatch(syp, mentor, pairs2027).score);
    }
    // Nor does which institution a mentor is from.
    const ranked = rankMentors(syp, mentors, pairs2027, 3);
    const swapped = rankMentors(
      syp,
      mentors.map((m) => ({ ...m, institutionId: 'some-famous-hospital' })),
      pairs2027,
      3,
    );
    expect(swapped.map((r) => r.mentorId)).toEqual(ranked.map((r) => r.mentorId));
  });

  it("doesn't let last year's pairings fill a returning mentor's places this year", async () => {
    const { returningMentor } = await newYear();
    // Their 2026 pairings alone would fill them: capacity equal to last year's load.
    const lastYear = store.mentorships.filter(
      (m) => m.mentorId === returningMentor.id && m.status === 'active' && mentorshipCohort(m) === '2026',
    ).length;
    expect(lastYear).toBeGreaterThan(0);
    returningMentor.capacity = lastYear;

    // A 2027 SYP whose profile fits them best.
    const syp = await createPerson({
      name: 'Cardiology SYP',
      role: 'mentee',
      programmeId: returningMentor.programmeId,
      email: 'cardio.syp@example.org',
      specialty: returningMentor.specialty,
      interests: returningMentor.interests,
      languages: returningMentor.languages,
      cohorts: ['2027'],
    });
    await batch.POST(req('POST', '/api/matching/batch'));
    const pair = store.mentorships.find((m) => m.menteeId === syp.id && m.status === 'active');
    expect(pair?.mentorId).toBe(returningMentor.id);
    expect(pair?.cohort).toBe('2027');
  });

  it('shortlists only 2027 mentors for a 2027 SYP', async () => {
    await newYear();
    const syp = store.people.find((p) => p.email === 'syp1@example.org')!;
    const res = await matches.GET(req('GET', `/api/matches?menteeId=${syp.id}&limit=20`));
    expect(res.status).toBe(200);
    const { data } = await json(res);
    for (const item of data.items) expect(item.mentor.cohorts).toContain('2027');
  });
});

describe('shortlists between equally good mentors', () => {
  it('do not always put the same, first-listed mentor at the top', () => {
    const base = getPeopleByRole(ALL_PROGRAMMES, 'mentor')[0]!;
    const mentors: Person[] = Array.from({ length: 10 }, (_, i) => ({
      ...base,
      id: `tie-mentor-${i}`,
      name: `Tie Mentor ${i}`,
      capacity: 3,
    }));
    const tops = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const syp = { ...getPeopleByRole(ALL_PROGRAMMES, 'mentee')[0]!, id: `tie-syp-${i}` };
      tops.add(rankMentors(syp, mentors, [], 1)[0]!.mentorId);
    }
    // Listed order alone would give one name thirty times.
    expect(tops.size).toBeGreaterThan(5);
  });

  it('prefer the mentor with the lighter load', () => {
    const base = getPeopleByRole(ALL_PROGRAMMES, 'mentor')[0]!;
    const busy = { ...base, id: 'busy', capacity: 8 };
    const free = { ...base, id: 'free', capacity: 8 };
    const syp = getPeopleByRole(ALL_PROGRAMMES, 'mentee')[0]!;
    // Both have 3+ places left, so their scores are equal; busy has 2 SYPs already.
    const pairs = [0, 1].map((i) => ({ ...store.mentorships[0]!, id: `p${i}`, mentorId: 'busy', status: 'active' as const }));
    expect(rankMentors(syp, [busy, free], pairs, 1)[0]!.mentorId).toBe('free');
  });
});

describe('the admin year panel flow', () => {
  it('starts 2027 in one step, shows 2027 empty, then uploads and matches it', async () => {
    const { startNewYear, yearSnapshot, cohortOverview } = await import('@/lib/cohort-admin');
    await signInAsAdmin();
    const before = yearSnapshot();
    expect(before.label).toBeNull(); // no years yet: everyone shown
    const everyone = before.mentors + before.mentees;

    // One step: everyone here is 2026, 2027 is current.
    const started = await startNewYear('2026', '2027');
    expect(started.ok).toBe(true);
    const y2027 = yearSnapshot();
    expect(y2027).toMatchObject({ label: '2027', mentors: 0, mentees: 0, unpaired: 0, activePairings: 0 });
    const y2026 = cohortOverview().cohorts.find((c) => c.label === '2026')!;
    expect(y2026.mentors + y2026.mentees).toBe(everyone);
    // Repeating it is harmless.
    expect((await startNewYear('2026', '2027')).ok).toBe(true);
    expect(store.cohorts).toHaveLength(2);

    // Upload 2027 (no cohort sent: the current year is used) and match.
    const mentorCsv = `name,email,capacity\n${[1, 2, 3].map((i) => `M${i},m${i}@ex.org,2`).join('\n')}\n`;
    expect((await mentorsImport.POST(req('POST', '/api/mentors/import', { csvContent: mentorCsv }))).status).toBe(200);
    const sypCsv = `name,email\n${[1, 2, 3, 4, 5, 6, 7].map((i) => `S${i},s${i}@ex.org`).join('\n')}\n`;
    expect((await menteesImport.POST(req('POST', '/api/mentees/import', { csvContent: sypCsv }))).status).toBe(200);
    expect(yearSnapshot()).toMatchObject({ mentors: 3, mentees: 7, unpaired: 7, openPlaces: 6 });

    const res = await json(await batch.POST(req('POST', '/api/matching/batch')));
    // Six places for seven SYPs: six paired, one waiting, nobody over capacity.
    expect(res.data).toMatchObject({ matchedCount: 6, remainingUnpaired: 1 });
    expect(yearSnapshot()).toMatchObject({ unpaired: 1, openPlaces: 0, activePairings: 6 });

    // 2026 is still all there.
    const after2026 = cohortOverview().cohorts.find((c) => c.label === '2026')!;
    expect(after2026.mentors + after2026.mentees).toBe(everyone);
    expect(after2026.pairings).toBe(y2026.pairings);
  });

  it('refuses two years with the same name', async () => {
    const { startNewYear } = await import('@/lib/cohort-admin');
    expect((await startNewYear('2027', '2027')).ok).toBe(false);
    expect((await startNewYear('', '2027')).ok).toBe(false);
  });
});

describe('General and Women Mentoring Women are matched apart', () => {
  async function setUp() {
    const { startNewYear } = await import('@/lib/cohort-admin');
    await signInAsAdmin();
    expect((await startNewYear('2026', '2027')).ok).toBe(true);
    const upload = async (route: typeof mentorsImport, path: string, category: string, csv: string) => {
      const res = await route.POST(req('POST', path, { csvContent: csv, category }));
      expect(res.status).toBe(200);
      return (await json(res)).data;
    };
    // Same specialty everywhere, so only the category can keep them apart.
    const rows = (prefix: string, n: number, extra = '') =>
      Array.from({ length: n }, (_, i) => `${prefix} ${i + 1},${prefix.toLowerCase().replace(/ /g, '')}${i + 1}@ex.org,Public health${extra}`).join('\n');
    // General: 2 mentors × 4 places = 8 places for 3 SYPs — plenty spare.
    await upload(mentorsImport, '/api/mentors/import', 'general', `name,email,specialty,capacity\n${rows('Gen Mentor', 2, ',4')}\n`);
    await upload(menteesImport, '/api/mentees/import', 'general', `name,email,specialty\n${rows('Gen SYP', 3)}\n`);
    // WMW: 1 mentor × 2 places for 4 SYPs — short by two.
    const wmw = await upload(mentorsImport, '/api/mentors/import', 'wmw', `name,email,specialty,capacity\n${rows('Wmw Mentor', 1, ',2')}\n`);
    expect(wmw.category).toBe('wmw');
    await upload(menteesImport, '/api/mentees/import', 'wmw', `name,email,specialty\n${rows('Wmw SYP', 4)}\n`);
  }

  it('records each upload under its form, counts them apart and flags the WMW shortfall', async () => {
    await setUp();
    const { yearSnapshot } = await import('@/lib/cohort-admin');
    const snap = yearSnapshot();
    expect(snap.byCategory.general).toMatchObject({ mentors: 2, mentees: 3, unpaired: 3, openPlaces: 8 });
    expect(snap.byCategory.wmw).toMatchObject({ mentors: 1, mentees: 4, unpaired: 4, openPlaces: 2 });
    const wmwPeople = store.people.filter((p) => p.name.startsWith('Wmw'));
    expect(wmwPeople.every((p) => p.category === 'wmw')).toBe(true);
  });

  it('never pairs across programmes, even when the other one has places to spare', async () => {
    await setUp();
    const res = await json(await batch.POST(req('POST', '/api/matching/batch')));
    // 3 General paired; only 2 of 4 WMW — the 6 spare General places are not used for them.
    expect(res.data).toMatchObject({ matchedCount: 5, remainingUnpaired: 2 });
    const byId = new Map(store.people.map((p) => [p.id, p]));
    const pairs2027 = store.mentorships.filter((m) => mentorshipCohort(m) === '2027');
    expect(pairs2027).toHaveLength(5);
    for (const m of pairs2027) {
      const mentor = byId.get(m.mentorId)!;
      const syp = byId.get(m.menteeId)!;
      expect(mentor.name.slice(0, 3)).toBe(syp.name.slice(0, 3)); // Gen with Gen, Wmw with Wmw
    }
  });

  it('shortlists only same-programme mentors and refuses a cross-programme approval', async () => {
    await setUp();
    const wmwSyp = store.people.find((p) => p.name === 'Wmw SYP 1')!;
    const genMentor = store.people.find((p) => p.name === 'Gen Mentor 1')!;
    const mentors = getPeopleByRole(ALL_PROGRAMMES, 'mentor');
    const shortlist = rankMentors(wmwSyp, mentors, store.mentorships, 10);
    expect(shortlist.length).toBeGreaterThan(0);
    expect(shortlist.every((r) => store.people.find((p) => p.id === r.mentorId)!.name.startsWith('Wmw'))).toBe(true);

    const res = await matches.POST(
      req('POST', '/api/matches', { menteeId: wmwSyp.id, mentorId: genMentor.id, score: 50 }),
    );
    expect(res.status).toBe(400);
    expect((await json(res)).error).toMatch(/different programmes/);
  });

  it('refuses an unknown programme and moves a returning person to the form they used this year', async () => {
    await setUp();
    const bad = await mentorsImport.POST(
      req('POST', '/api/mentors/import', { csvContent: 'name,email\nX,x@ex.org\n', category: 'surgery' }),
    );
    expect(bad.status).toBe(400);
    // Gen Mentor 1 applies through the WMW form this time.
    await mentorsImport.POST(
      req('POST', '/api/mentors/import', { csvContent: 'name,email\nGen Mentor 1,genmentor1@ex.org\n', category: 'wmw' }),
    );
    expect(store.people.filter((p) => p.email === 'genmentor1@ex.org')).toHaveLength(1);
    expect(store.people.find((p) => p.email === 'genmentor1@ex.org')!.category).toBe('wmw');
  });
});
