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

/** Parses CSV text into array of object records */
export function parseCsvText(text: string): Record<string, string>[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const headers = lines[0]!.split(',').map((h) => h.trim().replace(/^["']|["']$/g, '').toLowerCase());
  const results: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const rawLine = lines[i]!;
    // Match CSV fields supporting quoted strings with commas
    const values: string[] = [];
    let insideQuote = false;
    let current = '';

    for (let charIdx = 0; charIdx < rawLine.length; charIdx++) {
      const char = rawLine[charIdx];
      if (char === '"' || char === "'") {
        insideQuote = !insideQuote;
      } else if (char === ',' && !insideQuote) {
        values.push(current.trim().replace(/^["']|["']$/g, ''));
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current.trim().replace(/^["']|["']$/g, ''));

    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx] ?? '';
    });
    results.push(row);
  }

  return results;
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
    const specialtyRaw =
      row['specialty'] || row['clinical specialty'] || row['department'] || row['area of interest'] || 'Internal Medicine';
    const title =
      row['title'] ||
      row['role/title'] ||
      row['position'] ||
      (role === 'mentor' ? 'Attending Physician' : 'Medical Student');
    const stage =
      row['stage'] ||
      row['level'] ||
      row['year'] ||
      row['training level'] ||
      (role === 'mentor' ? 'Attending' : 'PGY-1');
    const institutionId = row['institutionid'] || row['institution'] || row['institution id'] || 'inst-jhu';
    const location = row['location'] || row['city/country'] || row['region'] || 'Global';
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
