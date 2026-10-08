import { describe, expect, it } from 'vitest';
import { MATCH_WEIGHTS, activeLoad, rankMentors, scoreMatch, sortByApplicationOrder } from '@/lib/matching';
import type { Mentorship, Person } from '@/lib/types';

function person(overrides: Partial<Person> & Pick<Person, 'id' | 'role'>): Person {
  return {
    name: 'Dr. Test Person',
    title: 'Clinician',
    specialty: 'Cardiology',
    stage: 'PGY-2',
    institutionId: 'inst-a',
    location: 'Boston, MA',
    languages: ['English'],
    interests: [],
    email: 'test@example.org',
    ...overrides,
  } as Person;
}

const mentee = person({
  id: 'p-mentee',
  role: 'mentee',
  specialty: 'Cardiology',
  interests: ['Global Health', 'Health Equity'],
  languages: ['English', 'French'],
  timezoneOffset: -5,
});

function mentorship(overrides: Partial<Mentorship>): Mentorship {
  return {
    id: 'ms',
    programmeId: 'prog-test',
    mentorId: 'p-mentor',
    menteeId: 'p-other',
    track: 'Track',
    startedAt: new Date().toISOString(),
    status: 'active',
    sessionsCompleted: 4,
    sessionsPlanned: 8,
    messagesLast30d: 10,
    lastActivityAt: new Date().toISOString(),
    goalsCompleted: 2,
    goalsTotal: 5,
    missedMeetings: 0,
    flags: [],
    clinicalHealth: 80,
    researchProgress: 70,
    ...overrides,
  };
}

describe('activeLoad', () => {
  it('counts only active pairings for that mentor', () => {
    const rows = [
      mentorship({ id: 'a', mentorId: 'p-mentor' }),
      mentorship({ id: 'b', mentorId: 'p-mentor', status: 'completed' }),
      mentorship({ id: 'c', mentorId: 'p-other-mentor' }),
    ];
    expect(activeLoad('p-mentor', rows)).toBe(1);
  });
});

describe('scoreMatch', () => {
  const idealMentor = person({
    id: 'p-ideal',
    role: 'mentor',
    name: 'Dr. Ideal Match',
    specialty: 'Cardiology',
    interests: ['Global Health', 'Health Equity'],
    languages: ['English', 'French'],
    timezoneOffset: -5,
    capacity: 4,
  });

  it('scores a perfectly aligned, uncommitted mentor at 100', () => {
    const result = scoreMatch(mentee, idealMentor, []);
    expect(result.score).toBe(100);
    expect(result.concerns).toEqual([]);
    expect(result.capacityUsed).toBe(0);
  });

  it('explains every reason it awarded', () => {
    const result = scoreMatch(mentee, idealMentor, []);
    const titles = result.reasons.map((r) => r.title);
    expect(titles).toContain('Clinical Specialty Alignment');
    expect(titles).toContain('Global Health Experience');
    expect(titles).toContain('Language Proficiency');
    // Never cited under the borderless policy: time zones contribute nothing,
    // and an explanation must not claim a reason the arithmetic did not pay
    // for. A programme running an older policy with a non-zero weight still
    // gets it.
    expect(titles).not.toContain('Time zone compatibility');
    expect(result.reasons.every((r) => r.detail.length > 0)).toBe(true);
    // Every reason shown carries real weight in the running policy.
    expect(result.reasons.every((r) => r.weight > 0)).toBe(true);
  });

  it('penalises a mentor at capacity and says so', () => {
    const load = [
      mentorship({ id: '1', mentorId: 'p-ideal' }),
      mentorship({ id: '2', mentorId: 'p-ideal' }),
      mentorship({ id: '3', mentorId: 'p-ideal' }),
      mentorship({ id: '4', mentorId: 'p-ideal' }),
    ];
    const result = scoreMatch(mentee, idealMentor, load);

    expect(result.capacityUsed).toBe(4);
    expect(result.score).toBe(100 - MATCH_WEIGHTS.capacity);
    expect(result.concerns[0]).toMatch(/full capacity/);
  });

  it('flags an indirect specialty and a missing shared language', () => {
    const mismatched = person({
      id: 'p-mismatch',
      role: 'mentor',
      specialty: 'Psychiatry',
      interests: [],
      languages: ['Portuguese'],
      location: 'Lisbon, PT',
      institutionId: 'inst-b',
      capacity: 4,
    });
    const result = scoreMatch(mentee, mismatched, []);

    expect(result.score).toBeLessThan(60);
    expect(result.concerns).toEqual(
      expect.arrayContaining([
        expect.stringContaining('Specialty overlap is indirect'),
        'No shared working language on file.',
      ]),
    );
  });

  it('projects an uplift bounded to 3–30%', () => {
    const result = scoreMatch(mentee, idealMentor, []);
    expect(result.projectedUplift).toBeGreaterThanOrEqual(3);
    expect(result.projectedUplift).toBeLessThanOrEqual(30);
  });
});

describe('rankMentors', () => {
  const mentors = [
    person({ id: 'p-weak', role: 'mentor', specialty: 'Psychiatry', languages: ['German'] }),
    person({
      id: 'p-strong',
      role: 'mentor',
      specialty: 'Cardiology',
      interests: ['Global Health', 'Health Equity'],
      languages: ['English', 'French'],
    }),
    person({ id: 'p-middle', role: 'mentor', specialty: 'Cardiology', languages: ['English'] }),
  ];

  it('returns the best mentor first', () => {
    const [best, ...rest] = rankMentors(mentee, mentors, [], 3);
    expect(best!.mentorId).toBe('p-strong');
    expect(rest.map((r) => r.score).every((score) => score <= best!.score)).toBe(true);
  });

  it('honours the limit and ignores non-mentors', () => {
    const withMentee = [...mentors, person({ id: 'p-not-a-mentor', role: 'mentee' })];
    const results = rankMentors(mentee, withMentee, [], 2);

    expect(results).toHaveLength(2);
    expect(results.map((r) => r.mentorId)).not.toContain('p-not-a-mentor');
  });
});

describe('sortByApplicationOrder', () => {
  // The batch matching route claims to process mentees "in strict queue
  // order" — this is what makes that a guarantee instead of an unenforced
  // comment. Person has no createdAt of its own; appliedAt is the field
  // that backs the claim.
  it('orders oldest application first', () => {
    const late = person({ id: 'p-late', role: 'mentee', appliedAt: '2026-03-03T00:00:00.000Z' });
    const early = person({ id: 'p-early', role: 'mentee', appliedAt: '2026-01-01T00:00:00.000Z' });
    const middle = person({ id: 'p-middle', role: 'mentee', appliedAt: '2026-02-02T00:00:00.000Z' });

    const ordered = sortByApplicationOrder([late, early, middle]);

    expect(ordered.map((p) => p.id)).toEqual(['p-early', 'p-middle', 'p-late']);
  });

  it('treats a missing appliedAt as oldest, not last', () => {
    const withDate = person({ id: 'p-dated', role: 'mentee', appliedAt: '2026-01-01T00:00:00.000Z' });
    const legacy = person({ id: 'p-legacy', role: 'mentee' });
    delete (legacy as Partial<Person>).appliedAt;

    const ordered = sortByApplicationOrder([withDate, legacy]);

    expect(ordered.map((p) => p.id)).toEqual(['p-legacy', 'p-dated']);
  });

  it('does not mutate the input array', () => {
    const input = [
      person({ id: 'p-b', role: 'mentee', appliedAt: '2026-02-01T00:00:00.000Z' }),
      person({ id: 'p-a', role: 'mentee', appliedAt: '2026-01-01T00:00:00.000Z' }),
    ];
    const originalOrder = input.map((p) => p.id);

    sortByApplicationOrder(input);

    expect(input.map((p) => p.id)).toEqual(originalOrder);
  });
});
