import { NextResponse } from 'next/server';
import { readAuth, type AuthContext } from './auth/session';
import { can, type Permission } from './auth/policy';
import { resolveMentorship } from './auth/access';
import type { Mentorship } from './types';
import { hydrate, type Collection } from './data/hydrate';

/**
 * Route-handler guards.
 *
 * Handlers call `guard()` (optionally with a permission) and either get the
 * caller's auth context or a ready-made 401/403 response to return.
 *
 * A permission alone is never enough for a route that takes a record id —
 * `can()` only checks the caller's *role*. Those routes must also call
 * `guardMentorship()`, which checks that this particular record is theirs.
 */

export const unauthorized = () =>
  NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 });

export const forbidden = (message = 'Your role cannot perform that action.') =>
  NextResponse.json({ error: message }, { status: 403 });

export type Guarded =
  | { ok: true; auth: AuthContext }
  | { ok: false; response: NextResponse };

export async function guard(
  permission?: Permission,
  collections?: Collection[],
): Promise<Guarded> {
  // Load this request's snapshot of the domain data before anything reads it.
  await hydrate(collections);

  const auth = await readAuth();
  if (!auth) return { ok: false, response: unauthorized() };
  if (permission && !can(auth.role, permission)) {
    return { ok: false, response: forbidden() };
  }
  return { ok: true, auth };
}

/**
 * Deliberately identical to a genuine miss.
 *
 * Answering 403 for "exists but not yours" and 404 for "no such id" would turn
 * the endpoint into an oracle for enumerating real mentorship ids, so both
 * answer the same way.
 */
export const noSuchRecord = (what = 'mentorship') =>
  NextResponse.json({ error: `No such ${what}.` }, { status: 404 });

export type MentorshipGuarded =
  | { ok: true; auth: AuthContext; mentorship: Mentorship }
  | { ok: false; response: NextResponse };

/**
 * The guard every mentorship-scoped route needs: authenticates, checks the
 * role permission, *and* checks that this record belongs to the caller.
 *
 * `level: 'private'` (the default) means participants only — message bodies,
 * shared notes, agenda, action items, calls. `level: 'read'` also admits
 * coordinators and institution leads, who need pairing metadata to triage.
 */
export async function guardMentorship(
  mentorshipId: string | undefined | null,
  options: {
    permission?: Permission;
    level?: 'private' | 'read';
    collections?: Collection[];
  } = {},
): Promise<MentorshipGuarded> {
  const auth = await guard(options.permission, options.collections);
  if (!auth.ok) return auth;

  if (!mentorshipId) return { ok: false, response: noSuchRecord() };

  const resolved = resolveMentorship(auth.auth, mentorshipId, options.level ?? 'private');
  if (!resolved.ok) return { ok: false, response: noSuchRecord() };

  return { ok: true, auth: auth.auth, mentorship: resolved.mentorship };
}
