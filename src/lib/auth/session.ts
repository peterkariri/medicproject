import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getIdentityFor, getPerson } from '../db';
import type { Person, Role } from '../types';
import { sign, unsign } from './crypto';
import { homeFor } from './policy';
import { SESSION_COOKIE } from './constants';
import {
  SESSION_TTL_MS,
  createSession,
  getSessionRecord,
  getUser,
  revokeSession,
  type SessionRecord,
  type User,
} from './store';

/** Server-side session plumbing: cookie ⇄ session record ⇄ account ⇄ profile. */

export { SESSION_COOKIE } from './constants';

interface CookiePayload {
  sid: string;
  uid: string;
}

export interface AuthContext {
  session: SessionRecord;
  account: User;
  /** Role the UI should render — the account's own role, or an admin's "view as". */
  role: Role;
  /** Profile the UI should render for that role. */
  user: Person;
  /** True while an admin is previewing another console. */
  impersonating: boolean;
}

export function sessionCookieValue(session: SessionRecord): string {
  return sign({ sid: session.id, uid: session.userId } satisfies CookiePayload);
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: process.env.NODE_ENV === 'production' ? 'strict' as const : 'lax' as const,
  path: '/',
  secure: process.env.NODE_ENV === 'production',
  maxAge: Math.floor(SESSION_TTL_MS / 1000),
};

/** Issues a session for a freshly authenticated account and sets the cookie. */
export async function startSession(userId: string): Promise<SessionRecord> {
  const headerList = await headers();
  const session = await createSession(userId, headerList.get('user-agent'));
  const store = await cookies();
  store.set(SESSION_COOKIE, sessionCookieValue(session), sessionCookieOptions);
  return session;
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const payload = unsign<CookiePayload>(store.get(SESSION_COOKIE)?.value);
  if (payload) await revokeSession(payload.sid);
  store.delete(SESSION_COOKIE);
}

/**
 * Resolves the signed-in account, or null when there is genuinely no valid
 * session — an absent/unsigned cookie, or a session/account row that really
 * doesn't exist.
 *
 * Deliberately does *not* return null for a valid session whose person
 * record can't be found: `getPerson` reads the in-memory store that
 * `hydrate()` fills, and a real person going missing from an otherwise-valid
 * account almost always means the `people` collection failed to hydrate for
 * this request (a Supabase hiccup — clock skew rejecting the JWT, a dropped
 * connection), not that the account stopped existing. Treating that the same
 * as "not logged in" used to silently bounce a fully authenticated user to
 * /login and back, which reads as the whole app randomly breaking on
 * navigation — a real profile lookup failure should surface as an error the
 * caller can retry, not an unexplained sign-out.
 */
export async function readAuth(): Promise<AuthContext | null> {
  const store = await cookies();
  const payload = unsign<CookiePayload>(store.get(SESSION_COOKIE)?.value);
  if (!payload) return null;

  const session = await getSessionRecord(payload.sid);
  if (!session || session.userId !== payload.uid) return null;

  const account = await getUser(session.userId);
  if (!account || account.status !== 'active') return null;

  const impersonating = account.role === 'admin' && session.viewAs !== null;
  const role: Role = impersonating ? session.viewAs! : account.role;
  const person = impersonating ? getIdentityFor(role) : getPerson(account.personId);
  if (!person) {
    throw new Error(
      `Signed in as ${account.email}, but their profile (${account.personId}) didn't load — likely a transient database hiccup, not a real missing account. Refreshing usually resolves this.`,
    );
  }

  return { session, account, role, user: person, impersonating };
}

/** Page-level guard: sends anonymous visitors to sign-in. */
export async function requireAuth(nextPath?: string): Promise<AuthContext> {
  const auth = await readAuth();
  if (!auth) {
    redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : '/login');
  }
  return auth;
}

/**
 * Console guard: signs the visitor in first, then bounces them to their own
 * console if this one is not theirs to open.
 */
export async function requireRole(allowed: Role[]): Promise<AuthContext> {
  const auth = await requireAuth();
  if (!allowed.includes(auth.role)) redirect(homeFor(auth.role));
  return auth;
}
