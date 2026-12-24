import { NextResponse } from 'next/server';
import { forbidden, guard, noSuchRecord, type Guarded } from './api-auth';
import type { AuthContext } from './auth/session';
import { SETS } from './data/hydrate';
import { getModule, type Outcome } from './lms';
import type { LmsModule } from './types';

/**
 * Guards for the learning-module routes.
 *
 * Writes are refused while an admin previews another console: the preview
 * shows a real mentor's or mentee's data, and changing it from there would
 * act in their name.
 */
export async function guardLms(
  permission: 'lms.author' | 'lms.learn' | 'lms.guide' | 'lms.stats',
  { write = false } = {},
): Promise<Guarded> {
  const auth = await guard(permission, SETS.lms);
  if (!auth.ok) return auth;
  if (write && auth.auth.impersonating) {
    return { ok: false, response: forbidden('Leave the console preview to change learning modules.') };
  }
  return auth;
}

/** A track module, for an admin who builds the tracks; a 404 otherwise. */
export async function guardTrackModule(
  id: string,
  options: { write?: boolean } = {},
): Promise<{ ok: true; auth: AuthContext; mod: LmsModule } | { ok: false; response: NextResponse }> {
  const auth = await guardLms('lms.author', options);
  if (!auth.ok) return auth;
  const mod = getModule(id);
  if (!mod) return { ok: false, response: noSuchRecord('module') };
  return { ok: true, auth: auth.auth, mod };
}

export function outcome<T>(result: Outcome<T>, onOk: (value: T) => NextResponse): NextResponse {
  if (result.ok) return onOk(result.value);
  return NextResponse.json({ error: result.error }, { status: result.status });
}
