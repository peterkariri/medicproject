import { beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * The GHMe application forms as they really are — name in parts, a primary
 * email beside Google's own, numbered topic priorities — uploaded and matched
 * by an admin who belongs to no programme, as on the live site. Found in a
 * rehearsal on a copy of the live data before the 2027 General upload.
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
import * as batch from '@/app/api/matching/batch/route';
import * as menteesImport from '@/app/api/mentees/import/route';
import * as mentorsImport from '@/app/api/mentors/import/route';
import { SESSION_COOKIE, sessionCookieValue } from '@/lib/auth/session';
import { __resetAuthStore, createSession, createUser } from '@/lib/auth/store';
import { __resetRateLimits } from '@/lib/auth/rate-limit';
import { categoryOf } from '@/lib/categories';
import { mentorshipCohort } from '@/lib/cohorts';
import { store } from '@/lib/data/store';
import { applyMapping, parseCsv, processApplicantRows, suggestMapping } from '@/lib/data/import';
import { __resetStore, approveMatch, createPerson, homeProgramme } from '@/lib/db';

const req = (path: string, body: unknown) =>
  new Request(`https://ghmp.test${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
const json = async (res: Response) => ({ status: res.status, ...((await res.json()) as { data?: any; error?: string }) });
const csv = (rows: string[][]) =>
  rows.map((r) => r.map((v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(',')).join('\n') + '\n';

const SYP_HEAD = [
  'Timestamp', 'Email Address', 'First Name(s)', 'Last Name', 'English level',
  'Other languages you are proficient in (i.e. expert/professional or native level)', 'Education level',
  'Current work position, organization', 'Primary email address', 'Current Location (Country):', 'What year',
  'Professional experience', 'Priority 1', 'Priority 2', 'Priority 3', 'Priority 4 (Optional)', 'Priority 5 (Optional)',
  'Priority 1 2', 'Research Consent: Do you consent to GHMe using your anonymized data for program evaluation and research publication?',
];
const MENTOR_HEAD = [
  'Timestamp', 'First Name', 'Middle Name', 'Last Name',
  'Professional Profile Picture: please upload your high-resolution JPEG or PNG file to this form.', 'English level',
  'Other languages you are proficient in (i.e. expert/professional  or native level)', 'Current work position, organization',
  'Primary email address', 'Current Location (Country):', 'Professional experience', 'Priority (Choose 5)',
  'Is there any professional you would recommend who you think would be interested in participating as a mentor in the GHMe program?',
];
const syp = (first: string, last: string, primary: string, collected = primary, country = 'Nigeria') => [
  '2026-12-01', collected, first, last, 'C1', 'Yoruba', "Master's", 'Radiographer, Lagos Hospital', primary, country, '',
  '4 - 5 years', '13. Research', '8. Environment, climate change and health', '17. Health policy', '', '',
  '3. To solve a problem/project', 'Yes, I consent',
];
const mentor = (first: string, middle: string, last: string, email: string) => [
  '2026-11-01', first, middle, last, 'https://drive.google.com/open?id=x', 'C2', 'French', 'Professor, Some University', email,
  'Kenya', 'More than 10 years', '13. Research, 17. Health policy, 8. Environment, climate change and health', 'someone@x.org',
];

describe('reading a GHMe form export', () => {
  it('maps the questions to the right fields', () => {
    const used = (head: string[]) => Object.fromEntries(Object.entries(suggestMapping(head)).filter(([, v]) => v));
    expect(used(SYP_HEAD)).toEqual({
      'First Name(s)': 'firstName',
      'Last Name': 'lastName',
      'Other languages you are proficient in (i.e. expert/professional or native level)': 'languages',
      'Current work position, organization': 'title',
      'Primary email address': 'email',
      'Current Location (Country):': 'location',
      'Professional experience': 'stage',
    });
    expect(used(MENTOR_HEAD)).toMatchObject({
      'First Name': 'firstName',
      'Middle Name': 'middleName',
      'Last Name': 'lastName',
      'Current work position, organization': 'title',
      'Priority (Choose 5)': 'interests',
    });
  });

  it('builds the full name, topics, languages and a usable email', () => {
    const read = (head: string[], rows: string[][], role: 'mentor' | 'mentee') => {
      const parsed = parseCsv(csv([head, ...rows]));
      const mapping = suggestMapping(parsed.headers);
      const merged = parsed.rows.map((row) => {
        const lowered = Object.fromEntries(Object.entries(row).map(([k, v]) => [k.toLowerCase(), v]));
        return { ...lowered, ...applyMapping([row], mapping)[0] };
      });
      return processApplicantRows(merged, role, 'prog-x');
    };
    const syps = read(SYP_HEAD, [syp('Samson', 'Ategwu', 'sam@x.org'), syp('Owen', 'Moono', 'Moono', 'owen@x.org')], 'mentee');
    expect(syps.errors).toEqual([]);
    expect(syps.valid[0]).toMatchObject({
      name: 'Samson Ategwu',
      email: 'sam@x.org',
      title: 'Radiographer, Lagos Hospital',
      stage: '4 - 5 years',
      interests: ['Research', 'Environment, climate change and health', 'Health policy'],
      languages: ['English', 'Yoruba'],
    });
    // A surname typed where the email belongs: Google's own column is used.
    expect(syps.valid[1]!.email).toBe('owen@x.org');

    const mentors = read(MENTOR_HEAD, [mentor('HOSSAIN', 'MD', 'ALAMIN', 'h@x.org')], 'mentor');
    expect(mentors.valid[0]).toMatchObject({
      name: 'Hossain Alamin',
      title: 'Professor, Some University',
      interests: ['Research', 'Health policy', 'Environment, climate change and health'],
    });
  });
});

describe('an admin with no programme', () => {
  let programme = '';

  beforeEach(async () => {
    jar.clear();
    __resetStore();
    __resetAuthStore();
    __resetRateLimits();
    // As on the live site: the admin's own record has no programme.
    const admin = store.people.find((p) => p.role === 'admin')!;
    admin.programmeId = '';
    programme = homeProgramme(admin);
    const user = await createUser({
      email: `admin-noprog-${Date.now()}@example.org`, name: admin.name, role: 'admin', personId: admin.id,
      password: 'CorrectHorse42', preVerified: true,
    });
    jar.set(SESSION_COOKIE, sessionCookieValue(await createSession(user.id, 'vitest')));
    for (const action of ['create', 'activate']) {
      await adminCohorts.POST(req('/api/admin/cohorts', { action, label: '2027' }));
    }
  });

  it("uploads into the platform's programme, keeps a WMW-paired SYP in WMW, and matches", async () => {
    expect(programme).toBeTruthy();
    // Accepted to WMW and already in a WMW group this year…
    const wmwMentor = await createPerson({ name: 'W Mentor', role: 'mentor', programmeId: programme, email: 'wm@x.org', cohorts: ['2027'], category: 'wmw' });
    const both = await createPerson({ name: 'Blessing Ige', role: 'mentee', programmeId: programme, email: 'blessing@x.org', cohorts: ['2027'], category: 'wmw' });
    expect((await approveMatch(both.id, wmwMentor.id, 80, { decidedBy: wmwMentor.id })).ok).toBe(true);
    // …and someone an admin saved earlier with no programme.
    const orphan = await createPerson({ name: 'Ada Obi', role: 'mentee', programmeId: '', email: 'ada@x.org', cohorts: ['2027'], category: 'general' });

    const mentors = await json(
      await mentorsImport.POST(req('/api/mentors/import', {
        csvContent: csv([MENTOR_HEAD, mentor('Jane', '', 'Doe', 'jane@x.org'), mentor('John', '', 'Roe', 'john@x.org')]),
        cohort: '2027', category: 'general',
      })),
    );
    expect(mentors.status, mentors.error).toBe(200);
    expect(mentors.data.importedCount).toBe(2);

    const syps = await json(
      await menteesImport.POST(req('/api/mentees/import', {
        csvContent: csv([
          SYP_HEAD,
          syp('Samson', 'Ategwu', 'sam@x.org'),
          syp('Blessing', 'Ige', 'blessing@x.org'),
          syp('Ada', 'Obi', 'ada@x.org'),
        ]),
        cohort: '2027', category: 'general',
      })),
    );
    expect(syps.status, syps.error).toBe(200);
    expect(syps.data).toMatchObject({
      importedCount: 1,
      returningCount: 2,
      keptElsewhere: [{ name: 'Blessing Ige', email: 'blessing@x.org', programme: 'Women Mentoring Women' }],
    });
    // Nobody new is left without a programme, and the earlier one is taken in.
    expect(store.people.filter((p) => p.cohorts?.includes('2027') && (p.role === 'mentor' || p.role === 'mentee') && !p.programmeId)).toEqual([]);
    expect(orphan.programmeId).toBe(programme);
    expect(categoryOf(both)).toBe('wmw');

    const matched = await json(await batch.POST(req('/api/matching/batch', {})));
    expect(matched.status, matched.error).toBe(200);
    expect(matched.data.matchedCount).toBe(2);
    const general = store.mentorships.filter(
      (m) => mentorshipCohort(m) === '2027' && categoryOf(store.people.find((p) => p.id === m.menteeId)!) === 'general',
    );
    expect(general).toHaveLength(2);
    for (const m of general) expect(categoryOf(store.people.find((p) => p.id === m.mentorId)!)).toBe('general');
    // Blessing is still with her WMW mentor.
    expect(store.mentorships.find((m) => m.menteeId === both.id && m.status === 'active')?.mentorId).toBe(wmwMentor.id);
  });
});
