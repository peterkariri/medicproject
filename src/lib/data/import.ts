import type { Person, Specialty } from '@/lib/types';
import { randomId } from '@/lib/auth/crypto';
import { DEMO_PROGRAMME_ID } from '@/lib/seed';

export interface RawMentorRow {
  name: string;
  email: string;
  specialty?: string;
  title?: string;
  institutionId?: string;
  location?: string;
  capacity?: number | string;
  interests?: string | string[];
  languages?: string | string[];
}

export interface ParsedMentorResult {
  valid: Person[];
  errors: { row: number; error: string }[];
}

/** The two roles a call-for-applications roster can be bulk-imported as. */
export type ApplicantRole = 'mentor' | 'mentee';

/**
 * Converts a Google Sheet URL to its direct CSV export link.
 *
 * Returns `null` for anything that isn't recognizably a Google Sheets URL,
 * rather than falling back to the input unchanged — the caller fetches
 * whatever this returns server-side, so passing an arbitrary caller-supplied
 * URL straight through would let any coordinator make the server issue GET
 * requests to a host of their choosing (internal services, cloud metadata
 * endpoints, anything on the deployment's network).
 */
export function formatGoogleSheetCsvUrl(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'docs.google.com') return null;

  const match = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match || !match[1]) return null;
  const sheetId = match[1];
  return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;
}

/**
 * The fields the importer understands, and the words that identify each one
 * in a spreadsheet header.
 *
 * A Google Form writes the *question* as the column header — "What is your
 * full name?", "Which global health area do you work in?" — so the exact
 * aliases that match a hand-made sheet ("name", "email") never fire on a real
 * form export. These keyword sets exist to guess a mapping from question
 * text, which the admin then confirms or corrects before anything is written.
 */
export const IMPORT_FIELDS = [
  { key: 'name', label: 'Full name', required: true, keywords: ['full name', 'name', 'applicant', 'clinician'] },
  { key: 'email', label: 'Email address', required: true, keywords: ['email', 'e-mail', 'mail address'] },
  { key: 'specialty', label: 'Specialty / focus area', required: false, keywords: ['specialty', 'speciality', 'clinical area', 'global health area', 'area of global health', 'area of', 'focus area', 'department', 'field of', 'area of interest', 'which area'] },
  { key: 'title', label: 'Job title', required: false, keywords: ['title', 'position', 'job', 'occupation', 'profession'] },
  { key: 'stage', label: 'Career stage', required: false, keywords: ['stage', 'level', 'year of study', 'training level', 'seniority', 'year'] },
  { key: 'institution', label: 'Institution', required: false, keywords: ['institution', 'organisation', 'organization', 'university', 'employer', 'hospital', 'affiliation', 'where do you'] },
  { key: 'location', label: 'Country / location', required: false, keywords: ['country', 'location', 'city', 'region', 'based', 'nationality', 'reside'] },
  { key: 'capacity', label: 'Mentee capacity', required: false, keywords: ['capacity', 'how many mentees', 'number of mentees', 'max mentees'] },
  { key: 'interests', label: 'Interests', required: false, keywords: ['interest', 'focus areas', 'research', 'goals', 'topics'] },
  { key: 'languages', label: 'Languages', required: false, keywords: ['language', 'languages spoken', 'fluent'] },
] as const;

export type ImportFieldKey = (typeof IMPORT_FIELDS)[number]['key'];

/** header (as it appears in the sheet) -> canonical field key */
export type ColumnMapping = Record<string, ImportFieldKey | ''>;

/**
 * Best-effort guess at which column is which, so the admin confirms a mostly
 * correct mapping rather than building one from nothing.
 *
 * Longer keywords win over shorter ones ("full name" beats "name"), and each
 * field is claimed by at most one column — otherwise on a form where several
 * questions mention "name" every one of them would map to `name` and the last
 * would silently win.
 */
export function suggestMapping(headers: string[]): ColumnMapping {
  const scored: { header: string; key: ImportFieldKey; score: number }[] = [];

  for (const header of headers) {
    const h = header.toLowerCase();
    for (const field of IMPORT_FIELDS) {
      for (const kw of field.keywords) {
        if (h.includes(kw)) {
          // Longer keyword = more specific match. Exact header equality beats
          // everything, so "Name" does not lose to a question mentioning it.
          const score = h === kw ? 1000 : kw.length;
          scored.push({ header, key: field.key, score });
        }
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);

  const mapping: ColumnMapping = Object.fromEntries(headers.map((h) => [h, '' as const]));
  const claimed = new Set<string>();
  for (const { header, key } of scored) {
    if (mapping[header] || claimed.has(key)) continue;
    mapping[header] = key;
    claimed.add(key);
  }
  return mapping;
}

/**
 * Rewrites each row's keys from sheet headers to canonical field names, so
 * `processApplicantRows` sees the columns it already knows how to read.
 * Unmapped columns are dropped rather than carried through — they are form
 * questions the importer has no field for.
 */
export function applyMapping(
  rows: Record<string, string>[],
  mapping: ColumnMapping,
): Record<string, string>[] {
  return rows.map((row) => {
    const out: Record<string, string> = {};
    for (const [header, key] of Object.entries(mapping)) {
      if (!key) continue;
      const value = row[header] ?? row[header.toLowerCase()];
      if (value !== undefined) out[key] = value;
    }
    return out;
  });
}

/**
 * RFC 4180 CSV reader, returning the headers exactly as written plus the rows
 * keyed by them.
 *
 * The previous reader split the header line on every comma and treated both
 * `"` and `'` as quote characters. All three of the following break a real
 * Google Form export, and each corrupts silently — columns shift and the rows
 * import into the wrong fields rather than failing:
 *
 *  - A question containing a comma ("Your full name, as it should appear on
 *    your certificate") became two headers, shifting every later column.
 *  - A long-answer response containing a newline ended the record early,
 *    because the text was split into lines before quoting was considered.
 *  - An apostrophe — "O'Brien", "don't" — toggled quote state, swallowing the
 *    commas after it.
 *
 * This walks the whole document once instead, so a quoted field may contain
 * commas, newlines and apostrophes, and `""` is a literal quote.
 */
export function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const records: string[][] = [];
  let field = '';
  let record: string[] = [];
  let quoted = false;

  // Strip a UTF-8 BOM — Google Sheets exports one, and it would otherwise
  // become part of the first header's name.
  const input = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < input.length; i++) {
    const char = input[i];

    if (quoted) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      record.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      // Consume CRLF as one break.
      if (char === '\r' && input[i + 1] === '\n') i++;
      record.push(field);
      field = '';
      records.push(record);
      record = [];
    } else {
      field += char;
    }
  }
  record.push(field);
  if (record.some((f) => f !== '')) records.push(record);

  const nonEmpty = records.filter((r) => r.some((f) => f.trim() !== ''));
  if (nonEmpty.length === 0) return { headers: [], rows: [] };

  const headers = nonEmpty[0]!.map((h) => h.trim());
  const rows = nonEmpty.slice(1).map((values) => {
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = (values[idx] ?? '').trim();
    });
    return row;
  });

  return { headers, rows };
}

/**
 * Backwards-compatible wrapper: same rows, keys lower-cased.
 *
 * `processApplicantRows` looks columns up by lower-case alias (`row['email
 * address']`), so anything reaching it must be lower-cased. The preview uses
 * `parseCsv` directly, because the admin has to see a header's real wording
 * to recognise which form question it was.
 */
export function parseCsvText(text: string): Record<string, string>[] {
  const { rows } = parseCsv(text);
  return rows.map((row) =>
    Object.fromEntries(Object.entries(row).map(([k, v]) => [k.toLowerCase(), v])),
  );
}

/**
 * Normalizes and validates parsed rows into Person records.
 *
 * One parser for both sides of a cohort: a mentor roster and a mentee/SYP
 * roster come off the same kind of Google Form export, differing only in
 * which columns are meaningful (a mentee sheet has no "max mentees" column;
 * a mentor sheet rarely has a "stage" one) and a few role-appropriate
 * defaults. Splitting this into two near-identical functions was the
 * original shape, and it was the reason mentee bulk-import didn't exist —
 * every fix to header-matching or validation would have had to land twice.
 */
export function processApplicantRows(
  rows: Record<string, string>[],
  role: ApplicantRole,
  programmeId = DEMO_PROGRAMME_ID,
): ParsedMentorResult {
  const valid: Person[] = [];
  const errors: { row: number; error: string }[] = [];

  rows.forEach((row, index) => {
    const rowNum = index + 1;
    // Flexible header mapping (e.g. "Full Name", "Name", "Email Address", "Email")
    const name =
      row['name'] || row['full name'] || row[`${role} name`] || row['applicant name'] || row['clinician'] || '';
    const email = row['email'] || row['email address'] || row['contact email'] || '';
    // Defaults for a question the sheet didn't ask are neutral, not invented.
    // They were a hospital's ("Attending Physician", "PGY-1", "Internal
    // Medicine") and, worse, a real institution: every imported person was
    // filed under Johns Hopkins. No institution is better than a false one.
    const specialtyRaw =
      row['specialty'] || row['clinical specialty'] || row['department'] || row['area of interest'] || 'Global Health';
    const title =
      row['title'] ||
      row['role/title'] ||
      row['position'] ||
      (role === 'mentor' ? 'Mentor' : 'Student or young professional');
    const stage = row['stage'] || row['level'] || row['year'] || row['training level'] || '—';
    const institutionId = row['institutionid'] || row['institution'] || row['institution id'] || '';
    const location =
      row['location'] ||
      row['country'] ||
      row['country of residence'] ||
      row['city/country'] ||
      row['region'] ||
      'Not given';
    const capacityRaw = row['capacity'] || row['max mentees'] || '4';
    const interestsRaw =
      row['interests'] || row['research interests'] || row['focus areas'] || row['mentoring goals'] || '';
    const languagesRaw = row['languages'] || row['spoken languages'] || 'English';

    if (!name.trim()) {
      errors.push({ row: rowNum, error: 'Missing name' });
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      errors.push({ row: rowNum, error: 'Invalid email address' });
      return;
    }

    const interests = typeof interestsRaw === 'string'
      ? interestsRaw.split(/[,;|]/).map((s) => s.trim()).filter(Boolean)
      : interestsRaw;
    const languages = typeof languagesRaw === 'string'
      ? languagesRaw.split(/[,;|]/).map((s) => s.trim()).filter(Boolean)
      : languagesRaw;

    const person: Person = {
      id: randomId(`p-${role}-imp`),
      name: name.trim(),
      role,
      title: title.trim(),
      specialty: specialtyRaw as Specialty,
      stage: stage.trim(),
      institutionId: institutionId.trim(),
      location: location.trim(),
      languages: languages.length > 0 ? languages : ['English'],
      interests: interests.length > 0 ? interests : ['Clinical Teaching'],
      email: email.trim().toLowerCase(),
      programmeId,
      // Capacity/impact tracking only means something for the side of the
      // pairing that takes on mentees — createPerson() applies the same
      // conditional, this just avoids computing a capacity nobody reads.
      ...(role === 'mentor'
        ? {
            capacity: Math.max(1, Math.min(20, parseInt(String(capacityRaw), 10) || 4)),
            impactScore: 85,
            mentorshipHoursYtd: 0,
          }
        : {}),
    };

    valid.push(person);
  });

  return { valid, errors };
}
