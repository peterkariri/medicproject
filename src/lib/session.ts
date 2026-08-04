import { readAuth, requireAuth } from './auth/session';
import type { Person, Role } from './types';
import type { User } from './auth/store';

/**
 * Session helpers for server components.
 *
 * The active role now comes from the signed-in account (or, for admins, from
 * the console they are previewing) — never from a client-writable cookie.
 * Shared role constants live in `./roles` so client components can import them.
 */
export { DEFAULT_ROLE, ROLE_COOKIE, ROLE_HOME, ROLE_LABELS, isRole } from './roles';

export interface Session {
  role: Role;
  user: Person;
  account: User;
  impersonating: boolean;
}

/** Authenticated pages: redirects to sign-in when there is no valid session. */
export async function getSession(): Promise<Session> {
  const auth = await requireAuth();
  return {
    role: auth.role,
    user: auth.user,
    account: auth.account,
    impersonating: auth.impersonating,
  };
}

/** Non-blocking variant for routes that decide their own response. */
export async function getOptionalSession(): Promise<Session | null> {
  const auth = await readAuth();
  return auth
    ? { role: auth.role, user: auth.user, account: auth.account, impersonating: auth.impersonating }
    : null;
}

export async function getRole(): Promise<Role | null> {
  return (await readAuth())?.role ?? null;
}
