import { readFileSync, writeFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';

/*
 * A dress rehearsal on a copy of the live data, before doing the same on the
 * live site: the General 2027 uploads and Match, as the live admin (who has no
 * programme), through the real route handlers, against an in-memory copy of
 * the live tables. Nothing here can reach the database — it refuses to run
 * if one is configured.
 *
 *   GHMP_SIM_SNAPSHOT=snapshot.json GHMP_SIM_MENTORS=mentors.csv GHMP_SIM_SYPS=syps.csv \
 *   GHMP_SIM_REPORT=report.json SUPABASE_URL= SUPABASE_SECRET_KEY= SUPABASE_SERVICE_ROLE_KEY= \
 *   npx vitest run tests/sim-live-snapshot.test.ts
 *
 * Skipped unless GHMP_SIM_SNAPSHOT is set.
 */
const SNAPSHOT = process.env.GHMP_SIM_SNAPSHOT;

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

import * as batch from '@/app/api/matching/batch/route';
import * as menteesImport from '@/app/api/mentees/import/route';
import * as mentorsImport from '@/app/api/mentors/import/route';
import { SESSION_COOKIE, sessionCookieValue } from '@/lib/auth/session';
import { __resetAuthStore, createSession, createUser } from '@/lib/auth/store';
import { __resetRateLimits } from '@/lib/auth/rate-limit';
import { categoryOf } from '@/lib/categories';
import { mentorshipCohort } from '@/lib/cohorts';
import { store } from '@/lib/data/store';
import { __resetStore } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import type { Person } from '@/lib/types';

const req = (path: string, body: unknown) =>
  new Request(`https://ghmp.test${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
const json = async (res: Response) => ({ status: res.status, ...((await res.json()) as { data?: any; error?: string }) });

const YEAR = '2027';
const in2027 = (p: Person) => (p.cohorts ?? []).includes(YEAR);

describe.skipIf(!SNAPSHOT)('rehearsal on the live snapshot', () => {
  const report: Record<string, unknown> = {};

  beforeAll(async () => {
    if (supabase) throw new Error('A database is configured: refusing to rehearse against it. Blank SUPABASE_URL.');
    __resetStore();
    __resetAuthStore();
    __resetRateLimits();
    const snap = JSON.parse(readFileSync(SNAPSHOT!, 'utf8'));
    store.people = snap.people.map((p: Person) => ({ ...p, institutionId: p.institutionId ?? '' }));
    store.mentorships = snap.mentorships;
    store.cohorts = snap.cohorts;
    store.institutions = snap.institutions;
    store.approvedMatches = snap.approvedMatches;
    store.workspaces = [];

    // Signed in as the live admin, programme and all.
    const adminPerson = store.people.find((p) => p.role === 'admin' && !p.programmeId) ?? store.people.find((p) => p.role === 'admin')!;
    report.admin = { programmeId: adminPerson.programmeId ?? null };
    const user = await createUser({
      email: `rehearsal-${Date.now()}@example.org`,
      name: adminPerson.name,
      role: 'admin',
      personId: adminPerson.id,
      password: 'CorrectHorse42',
      preVerified: true,
    });
    jar.set(SESSION_COOKIE, sessionCookieValue(await createSession(user.id, 'vitest')));
  });

  const snapshotOf = () => {
    const people = store.people.filter((p) => (p.role === 'mentor' || p.role === 'mentee') && in2027(p));
    const count = (role: string, cat: string) => people.filter((p) => p.role === role && categoryOf(p) === cat).length;
    const pairs = store.mentorships.filter((m) => mentorshipCohort(m) === YEAR && m.status === 'active');
    const pairCat = (cat: string) =>
      pairs.filter((m) => categoryOf(store.people.find((p) => p.id === m.menteeId) ?? {}) === cat).length;
    return {
      mentors: { general: count('mentor', 'general'), wmw: count('mentor', 'wmw') },
      syps: { general: count('mentee', 'general'), wmw: count('mentee', 'wmw') },
      pairs: { general: pairCat('general'), wmw: pairCat('wmw') },
      noProgramme: people.filter((p) => !p.programmeId).map((p) => `${p.name} (${p.role})`),
    };
  };

  it('uploads the accepted General mentors and SYPs, then matches 2027', async () => {
    report.before = snapshotOf();
    const wmwPairsBefore = store.mentorships.filter((m) => mentorshipCohort(m) === YEAR).map((m) => `${m.menteeId}>${m.mentorId}`).sort();

    for (const [label, route, path, file] of [
      ['mentors', mentorsImport, '/api/mentors/import', process.env.GHMP_SIM_MENTORS],
      ['syps', menteesImport, '/api/mentees/import', process.env.GHMP_SIM_SYPS],
    ] as const) {
      const csvContent = readFileSync(file!, 'utf8');
      const preview = await json(await route.POST(req(path, { csvContent, cohort: YEAR, category: 'general', preview: true })));
      expect(preview.status, preview.error).toBe(200);
      const used = Object.fromEntries(Object.entries(preview.data.suggestedMapping).filter(([, v]) => v));
      const done = await json(await route.POST(req(path, { csvContent, cohort: YEAR, category: 'general' })));
      expect(done.status, done.error).toBe(200);
      report[label] = {
        rows: preview.data.rowCount,
        mapping: used,
        sample: preview.data.sample.slice(0, 3),
        imported: done.data.importedCount,
        returning: done.data.returning,
        keptElsewhere: done.data.keptElsewhere,
        notSaved: done.data.notSaved,
        errors: done.data.errors,
        invitesNotDelivered: done.data.invites.filter((i: any) => !i.delivered).length,
      };
    }
    report.afterUpload = snapshotOf();

    const matched = await json(await batch.POST(req('/api/matching/batch', {})));
    expect(matched.status, matched.error).toBe(200);
    report.match = { matched: matched.data.matchedCount, remainingUnpaired: matched.data.remainingUnpaired };
    report.afterMatch = snapshotOf();

    // WMW's 2027 pairs are untouched.
    const wmwPairsAfter = store.mentorships
      .filter((m) => mentorshipCohort(m) === YEAR && categoryOf(store.people.find((p) => p.id === m.menteeId) ?? {}) === 'wmw')
      .map((m) => `${m.menteeId}>${m.mentorId}`)
      .sort();
    report.wmwUnchanged = JSON.stringify(wmwPairsAfter) === JSON.stringify(wmwPairsBefore);

    // General pairs never cross into WMW, and no mentor is over their limit.
    const general2027 = store.mentorships.filter(
      (m) => mentorshipCohort(m) === YEAR && m.status === 'active' && categoryOf(store.people.find((p) => p.id === m.menteeId) ?? {}) === 'general',
    );
    report.crossCategory = general2027.filter((m) => categoryOf(store.people.find((p) => p.id === m.mentorId) ?? {}) !== 'general').length;
    const load = new Map<string, number>();
    for (const m of general2027) load.set(m.mentorId, (load.get(m.mentorId) ?? 0) + 1);
    const over = [...load].filter(([id, n]) => n > (store.people.find((p) => p.id === id)?.capacity ?? 4));
    report.overCapacity = over.length;
    report.mentorLoad = [...load.values()].reduce<Record<number, number>>((a, n) => ({ ...a, [n]: (a[n] ?? 0) + 1 }), {});
    const generalMentors = store.people.filter((p) => p.role === 'mentor' && in2027(p) && categoryOf(p) === 'general');
    report.mentorsWithNoSyp = generalMentors.filter((p) => !load.has(p.id)).length;
    report.sameCountryPairs = general2027.filter((m) => {
      const a = store.people.find((p) => p.id === m.menteeId);
      const b = store.people.find((p) => p.id === m.mentorId);
      return a && b && a.location && a.location === b.location;
    }).length;

    // One email, two records in the same role.
    const seen = new Map<string, number>();
    for (const p of store.people.filter((x) => (x.role === 'mentor' || x.role === 'mentee') && in2027(x))) {
      const k = `${p.role}:${p.email.trim().toLowerCase()}`;
      seen.set(k, (seen.get(k) ?? 0) + 1);
    }
    report.duplicateRecords2027 = [...seen].filter(([, n]) => n > 1).map(([k]) => k);
    // The same email as both mentor and SYP this year.
    const roles = new Map<string, Set<string>>();
    for (const p of store.people.filter((x) => (x.role === 'mentor' || x.role === 'mentee') && in2027(x))) {
      const e = p.email.trim().toLowerCase();
      roles.set(e, new Set([...(roles.get(e) ?? []), p.role]));
    }
    report.bothRoles2027 = [...roles].filter(([, r]) => r.size > 1).map(([e]) => e);
    // What a newly made General SYP looks like.
    const one = store.people.find((p) => p.role === 'mentee' && categoryOf(p) === 'general' && in2027(p));
    report.exampleSyp = one && { name: one.name, title: one.title, stage: one.stage, location: one.location, interests: one.interests, languages: one.languages, specialty: one.specialty };
    const oneMentor = generalMentors[0];
    report.exampleMentor = oneMentor && { name: oneMentor.name, title: oneMentor.title, stage: oneMentor.stage, location: oneMentor.location, interests: oneMentor.interests, languages: oneMentor.languages, capacity: oneMentor.capacity };

    if (process.env.GHMP_SIM_REPORT) writeFileSync(process.env.GHMP_SIM_REPORT, JSON.stringify(report, null, 2));
  }, 300_000);
});
