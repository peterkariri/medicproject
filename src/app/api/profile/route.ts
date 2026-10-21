import { badRequest, notFound, ok, readJson } from '@/lib/api';
import { forbidden, guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { SETS } from '@/lib/data/hydrate';
import { getPerson, updateProfile } from '@/lib/db';
import { parseProfilePatch } from '@/lib/profile';
import type { Person } from '@/lib/types';

/** What a person sees of, and can change on, their own profile. */
const view = (p: Person) => ({
  name: p.name,
  role: p.role,
  title: p.title,
  specialty: p.specialty,
  stage: p.stage,
  location: p.location,
  timezoneOffset: p.timezoneOffset ?? null,
  languages: p.languages,
  interests: p.interests,
  ...(p.role === 'mentor' ? { capacity: p.capacity ?? 4 } : {}),
});

/** GET /api/profile — your own profile. */
export const GET = withStore(async () => {
  const auth = await guard(undefined, SETS.session);
  if (!auth.ok) return auth.response;
  const person = getPerson(auth.auth.account.personId);
  if (!person) return notFound('Your profile could not be found.');
  return ok(view(person));
});

/**
 * PATCH /api/profile — edit your own profile.
 *
 * Always the signed-in account's own person record, never one named in the
 * request — and never while an admin is previewing another console, when
 * "your profile" on screen is someone else's.
 */
export const PATCH = withStore(async (request: Request) => {
  const auth = await guard(undefined, SETS.session);
  if (!auth.ok) return auth.response;
  if (auth.auth.impersonating) return forbidden('Leave the console preview to edit your own profile.');

  const limited = rateLimit(request, LIMITS.profile, 'profile', auth.auth.account.id);
  if (limited) return limited;

  const parsed = parseProfilePatch(await readJson(request), auth.auth.account.role);
  if (!parsed.ok) return badRequest(parsed.error);

  const updated = await updateProfile(auth.auth.account.personId, parsed.patch);
  if (!updated) return notFound('Your profile could not be found.');
  return ok(view(updated));
});
