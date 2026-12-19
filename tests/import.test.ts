import { beforeEach, describe, expect, it } from 'vitest';
import {
  applyMapping,
  formatGoogleSheetCsvUrl,
  parseCsv,
  parseCsvText,
  processApplicantRows,
  suggestMapping,
} from '@/lib/data/import';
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

  it('leaves people unassigned when a programme has no coordinators', () => {
    // It used to fall back to the demo coordinator, who doesn't exist on a
    // real database — every imported person was refused by its foreign key.
    const plan = distributeEqually([{ id: 1 }], 'prog-with-no-coordinators');
    expect(plan[0]!.coordinatorId).toBe('');
  });
});

describe('auto-mapping rescues a form whose headers match no alias', () => {
  // The exact failure a real upload hit: every row "Invalid email address",
  // because the email column was a question — "What is your email address?" —
  // that matches none of processApplicantRows' exact-key aliases. suggestMapping
  // catches it by keyword, and the import now applies that guess automatically.
  const formHeaders = [
    '"Timestamp","What is your full name?","What is your email address?","Which area of global health do you work in?","How many mentees are you able to support?"',
    '"2026/10/15 09:00","Dr Amara Okafor","amara.okafor@example.org","Infectious disease","2"',
    '"2026/10/15 09:05","Leena Uppal","leena@example.org","Health systems","3"',
  ].join('\n');

  it('maps question-style headers and imports every valid row', () => {
    const { headers } = parseCsv(formHeaders);
    const mapping = suggestMapping(headers);
    expect(mapping['What is your email address?']).toBe('email');
    expect(mapping['What is your full name?']).toBe('name');

    const mapped = applyMapping(parseCsv(formHeaders).rows, mapping);
    const { valid, errors } = processApplicantRows(mapped, 'mentor', DEMO_PROGRAMME_ID);
    expect(errors).toHaveLength(0);
    expect(valid).toHaveLength(2);
    expect(valid[0]!.email).toBe('amara.okafor@example.org');
  });

  it('handles the header variants a form throws at the email field', () => {
    for (const header of ['Email', 'E-mail Address', 'Your Email', 'Email ID', 'Please provide your email']) {
      const m = suggestMapping([header, 'Name']);
      expect(m[header]).toBe('email');
    }
  });

  it('still imports a plain hand-made sheet (email/name headers)', () => {
    const { headers, rows } = parseCsv('Name,Email\nAda Lovelace,ada@example.org');
    const mapped = applyMapping(rows, suggestMapping(headers));
    const { valid, errors } = processApplicantRows(mapped, 'mentee', DEMO_PROGRAMME_ID);
    expect(errors).toHaveLength(0);
    expect(valid[0]!.email).toBe('ada@example.org');
  });
});

describe('parsing a real Google Form export', () => {
  // A Google Form writes the question as the column header, and respondents
  // type whatever they like into the answers. Each of these three cases used
  // to shift every later column and import people into the wrong fields —
  // silently, because a shifted row still looks like a row.
  const sheet = [
    '"Timestamp","Your full name, as it should appear on your certificate","Email Address","Which global health area do you work in?","How many mentees can you take?"',
    '"2026/10/01 09:14:22","Aoife O\'Brien","aoife@example.org","Maternal, newborn and child health","2"',
    '"2026/10/01 10:02:11","Dr. Chen Wei","chen.wei@example.org","Health systems","3"',
    '"2026/10/02 08:30:00","Kofi Mensah","kofi@example.org","Infectious disease","1"',
  ].join('\n');

  it('keeps a comma inside a quoted header as one column', () => {
    const { headers } = parseCsv(sheet);
    expect(headers).toContain('Your full name, as it should appear on your certificate');
    expect(headers).toHaveLength(5);
  });

  it('does not treat an apostrophe as a quote character', () => {
    const { rows } = parseCsv(sheet);
    expect(rows[0]!['Your full name, as it should appear on your certificate']).toBe("Aoife O'Brien");
    // The column after the apostrophe is still intact — the old reader
    // swallowed it, because the apostrophe flipped it into "inside a quote".
    expect(rows[0]!['Email Address']).toBe('aoife@example.org');
  });

  it('keeps a comma inside a quoted answer out of the column count', () => {
    const { rows } = parseCsv(sheet);
    expect(rows[0]!['Which global health area do you work in?']).toBe(
      'Maternal, newborn and child health',
    );
    expect(rows[0]!['How many mentees can you take?']).toBe('2');
  });

  it('keeps a newline inside a long-answer response in the same record', () => {
    const withNewline = [
      '"Name","Email","Why do you want to mentor?"',
      '"Lena Haddad","lena@example.org","I want to give back.\n\nI had a mentor once."',
      '"Sam Idris","sam@example.org","Short answer."',
    ].join('\n');
    const { rows } = parseCsv(withNewline);
    expect(rows).toHaveLength(2);
    expect(rows[0]!['Why do you want to mentor?']).toContain('I had a mentor once.');
    expect(rows[1]!['Email']).toBe('sam@example.org');
  });

  it('reads an escaped double quote as a literal quote', () => {
    const { rows } = parseCsv('"Name","Note"\n"Ada","she said ""yes"" twice"');
    expect(rows[0]!['Note']).toBe('she said "yes" twice');
  });

  it('guesses the mapping from question text, one column per field', () => {
    const { headers } = parseCsv(sheet);
    const mapping = suggestMapping(headers);
    expect(mapping['Your full name, as it should appear on your certificate']).toBe('name');
    expect(mapping['Email Address']).toBe('email');
    expect(mapping['Which global health area do you work in?']).toBe('specialty');
    expect(mapping['How many mentees can you take?']).toBe('capacity');
    // Timestamp matches nothing and is left for the admin to leave unmapped.
    expect(mapping['Timestamp']).toBe('');
    // No field is claimed twice, so a second question mentioning "name"
    // cannot quietly overwrite the real one.
    const claimed = Object.values(mapping).filter(Boolean);
    expect(new Set(claimed).size).toBe(claimed.length);
  });

  it('rewrites rows onto canonical fields the importer already understands', () => {
    const { headers, rows } = parseCsv(sheet);
    const mapped = applyMapping(rows, suggestMapping(headers));
    expect(mapped[0]).toMatchObject({
      name: "Aoife O'Brien",
      email: 'aoife@example.org',
      specialty: 'Maternal, newborn and child health',
      capacity: '2',
    });
    // Unmapped questions are dropped rather than carried through.
    expect(mapped[0]).not.toHaveProperty('Timestamp');
  });

  it('still lower-cases keys for the existing alias lookups', () => {
    const legacy = parseCsvText('Full Name,Email Address\nAda Lovelace,ada@example.org');
    expect(legacy[0]!['full name']).toBe('Ada Lovelace');
    expect(legacy[0]!['email address']).toBe('ada@example.org');
  });
});
