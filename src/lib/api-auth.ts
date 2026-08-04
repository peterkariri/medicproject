import { NextResponse } from 'next/server';
import { readAuth, type AuthContext } from './auth/session';
import { can, type Permission } from './auth/policy';
import { hydrate } from './data/hydrate';

/**
 * Route-handler guards.
 *
 * Handlers call `guard()` (optionally with a permission) and either get the
 * caller's auth context or a ready-made 401/403 response to return.
 */

export const unauthorized = () =>
  NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 });

export const forbidden = (message = 'Your role cannot perform that action.') =>
  NextResponse.json({ error: message }, { status: 403 });

export type Guarded =
  | { ok: true; auth: AuthContext }
  | { ok: false; response: NextResponse };

export async function guard(permission?: Permission): Promise<Guarded> {
  // Load this request's snapshot of the domain data before anything reads it.
  await hydrate();

  const auth = await readAuth();
  if (!auth) return { ok: false, response: unauthorized() };
  if (permission && !can(auth.role, permission)) {
    return { ok: false, response: forbidden() };
  }
  return { ok: true, auth };
}
