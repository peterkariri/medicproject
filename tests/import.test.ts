import { beforeEach, describe, expect, it } from 'vitest';
import { formatGoogleSheetCsvUrl, parseCsvText, processApplicantRows } from '@/lib/data/import';
import { distributeEqually } from '@/lib/distribution';
import { __resetStore, createPerson } from '@/lib/db';
import { DEMO_PROGRAMME_ID } from '@/lib/seed';

describe('formatGoogleSheetCsvUrl', () => {
  // The coordinator import route fetches whatever this returns, server-side,
  // with no further checks — so this function is the only thing standing
  // between a coordinator-supplied URL and the server issuing an arbitrary
  // outbound request (internal services, cloud metadata endpoints, etc.).
  it('converts a real Google Sheets URL to its CSV export link', () => {
    expect(formatGoogleSheetCsvUrl('https://docs.google.com/spreadsheets/d/1BxAbC123/edit#gid=0')).toBe(
      'https://docs.google.com/spreadsheets/d/1BxAbC123/export?format=csv',
    );
  });

  it('rejects a non-Google host even when it mimics the path shape', () => {
    expect(formatGoogleSheetCsvUrl('https://evil.example.com/spreadsheets/d/1BxAbC123/edit')).toBeNull();
  });

  it('rejects a plausible-looking but unrelated docs.google.com path', () => {
    expect(formatGoogleSheetCsvUrl('https://docs.google.com/document/d/1BxAbC123/edit')).toBeNull();
  });

  it('rejects non-https and malformed input instead of passing it through', () => {
    expect(formatGoogleSheetCsvUrl('http://docs.google.com/spreadsheets/d/1BxAbC123/edit')).toBeNull();
    expect(formatGoogleSheetCsvUrl('javascript:alert(1)')).toBeNull();
    expect(formatGoogleSheetCsvUrl('not a url at all')).toBeNull();
    expect(formatGoogleSheetCsvUrl('http://169.254.169.254/latest/meta-data/')).toBeNull();
  });
});

describe('parseCsvText / processApplicantRows', () => {
  it('parses a well-formed CSV into valid mentor records', () => {
    const csv =
      'Name, Email, Specialty, Title, Location, Capacity, Interests, Languages\n' +
      'Dr. Jane Doe, jane@hospital.org, Cardiology, Attending, Boston MA, 6, Global Health, English';

    const { valid, errors } = processApplicantRows(parseCsvText(csv), 'mentor', DEMO_PROGRAMME_ID);

    expect(errors).toHaveLength(0);
    expect(valid).toHaveLength(1);
    expect(valid[0]!.name).toBe('Dr. Jane Doe');
    expect(valid[0]!.email).toBe('jane@hospital.org');
    // A caller-supplied capacity must survive — createPerson() used to
    // discard it and force every mentor to 4 regardless of the CSV value.
    expect(valid[0]!.capacity).toBe(6);
  });

  it('clamps out-of-range capacity into 1..20', () => {
    const rows = processApplicantRows([{ name: 'A', email: 'a@x.org', capacity: '999' }], 'mentor').valid;
    expect(rows[0]!.capacity).toBe(20);
  });

  it('flags rows missing a name or a valid email', () => {
    const { valid, errors } = processApplicantRows(
      [
        { name: '', email: 'a@x.org' },
        { name: 'B', email: 'not-an-email' },
      ],
      'mentor',
    );
    expect(valid).toHaveLength(0);
    expect(errors).toHaveLength(2);
  });

  it('parses a mentee/SYP roster with mentee-appropriate defaults, not a mentor\'s', () => {
    const csv =
      'Name, Email, Stage, Area of Interest\n' +
      'Amara Okafor, amara@student.edu, MS3, Global Surgery';

    const { valid, errors } = processApplicantRows(parseCsvText(csv), 'mentee', DEMO_PROGRAMME_ID);

    expect(errors).toHaveLength(0);
    expect(valid).toHaveLength(1);
    const mentee = valid[0]!;
    expect(mentee.role).toBe('mentee');
    expect(mentee.stage).toBe('MS3');
    expect(mentee.specialty).toBe('Global Surgery');
    // Capacity/impact tracking is a mentor-side concept — a mentee row must
    // not carry it just because the shared parser also handles mentors.
    expect(mentee.capacity).toBeUndefined();
    expect(mentee.impactScore).toBeUndefined();
  });
});

describe('distributeEqually', () => {
  beforeEach(() => {
    __resetStore();
  });

  it('round-robins across every coordinator in scope', async () => {
    const second = await createPerson({
      name: 'Second Coordinator',
      role: 'coordinator',
      programmeId: DEMO_PROGRAMME_ID,
      email: 'second-coordinator@ghmp.health',
    });

    const items = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];
    const plan = distributeEqually(items, DEMO_PROGRAMME_ID);

    const perCoordinator = new Map<string, number>();
    for (const p of plan) {
      perCoordinator.set(p.coordinatorId, (perCoordinator.get(p.coordinatorId) ?? 0) + 1);
    }
    // Two coordinators, four items — an "equal, unbiased" split means 2 and 2.
    expect([...perCoordinator.values()].sort()).toEqual([2, 2]);
    expect(perCoordinator.has(second.id)).toBe(true);
  });

  it('falls back to the seeded coordinator when a programme has none registered', () => {
    const plan = distributeEqually([{ id: 1 }], 'prog-with-no-coordinators');
    expect(plan[0]!.coordinatorId).toBe('p-priya-raman');
  });
});
