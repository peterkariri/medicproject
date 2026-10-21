import { SPECIALTIES, type Person, type Role, type Specialty } from './types';

/** The parts of a profile its owner may change themselves. */
export type ProfilePatch = Partial<
  Pick<Person, 'title' | 'location' | 'timezoneOffset' | 'languages' | 'interests' | 'specialty' | 'stage' | 'capacity'>
>;

type Parsed = { ok: true; patch: ProfilePatch } | { ok: false; error: string };

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : null);

/** A list from an array or a comma-separated string: trimmed, de-duplicated, capped. */
function list(v: unknown, maxItems: number, maxLen: number): string[] | null {
  const raw = Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : null;
  if (!raw) return null;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const t = text(item, maxLen);
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
  }
  return out.slice(0, maxItems);
}

/**
 * Validates a self-service profile edit.
 *
 * Only fields a person may own are accepted; anything else in the body — a
 * role, an email, a programme, another person's id — is ignored, not
 * applied. Name and email stay with the programme team, because they are
 * what an account is recognised by. Capacity is a mentor's alone: it is the
 * number of SYPs they have offered to take.
 */
export function parseProfilePatch(body: unknown, role: Role): Parsed {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Send the fields to change.' };
  const b = body as Record<string, unknown>;
  const patch: ProfilePatch = {};

  if ('title' in b) {
    const t = text(b.title, 120);
    if (!t) return { ok: false, error: 'Your title can’t be empty.' };
    patch.title = t;
  }
  if ('location' in b) {
    const t = text(b.location, 120);
    if (!t) return { ok: false, error: 'Your location can’t be empty.' };
    patch.location = t;
  }
  if ('stage' in b) {
    const t = text(b.stage, 60);
    patch.stage = t || '—';
  }
  if ('specialty' in b) {
    if (!SPECIALTIES.includes(b.specialty as Specialty)) return { ok: false, error: 'Choose a focus area from the list.' };
    patch.specialty = b.specialty as Specialty;
  }
  if ('languages' in b) {
    const l = list(b.languages, 10, 40);
    if (!l?.length) return { ok: false, error: 'List at least one language you can work in.' };
    patch.languages = l;
  }
  if ('interests' in b) {
    const l = list(b.interests, 15, 60);
    if (!l) return { ok: false, error: 'Interests should be a list.' };
    patch.interests = l;
  }
  if ('timezoneOffset' in b) {
    const n = Number(b.timezoneOffset);
    // Real offsets run from UTC−12 to UTC+14, in quarter hours.
    if (!Number.isFinite(n) || n < -12 || n > 14 || Math.round(n * 4) !== n * 4) {
      return { ok: false, error: 'Choose a time zone between UTC−12 and UTC+14.' };
    }
    patch.timezoneOffset = n;
  }
  if ('capacity' in b) {
    if (role !== 'mentor') return { ok: false, error: 'Only mentors set a capacity.' };
    const n = Number(b.capacity);
    if (!Number.isInteger(n) || n < 1 || n > 6) return { ok: false, error: 'Capacity is between 1 and 6 SYPs.' };
    patch.capacity = n;
  }

  if (Object.keys(patch).length === 0) return { ok: false, error: 'Nothing to change.' };
  return { ok: true, patch };
}
