import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getIdentityFor, getPerson } from '../db';
import { hydrate } from '../data/hydrate';
import { supabase, TABLES } from '../supabase';
import type { Person, Role } from '../types';
import { isRole } from '../roles';
import { sign, unsign } from './crypto';
import { homeFor } from './policy';
import { SESSION_COOKIE, SIGNED_IN_HINT_COOKIE } from './constants';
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
  // Script-readable on purpose (see SIGNED_IN_HINT_COOKIE); "lax" so it is
  // still present when someone arrives at the public site from a link.
  store.set(SIGNED_IN_HINT_COOKIE, '1', { ...sessionCookieOptions, httpOnly: false, sameSite: 'lax' });
  return session;
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const payload = unsign<CookiePayload>(store.get(SESSION_COOKIE)?.value);
  if (payload) await revokeSession(payload.sid);
  store.delete(SESSION_COOKIE);
  store.delete(SIGNED_IN_HINT_COOKIE);
}

/**
 * Falls back to a single-row Supabase lookup when the bulk `people` collection
 * didn't make it into the in-memory store this request. That bulk fetch pulls
 * up to 5,000 rows and is one of two dozen collections hydrate() loads in
 * parallel — worth retrying once there already, but if it still came up
 * empty, a full re-fetch of everyone isn't the fix. One row by primary key is
 * a far smaller, faster query and often succeeds even when the bulk one just
 * failed, since a transient hiccup (clock-skew JWT rejection, a dropped
 * connection) doesn't reliably repeat across two differently-sized requests.
 */
async function fetchPersonDirect(id: string): Promise<Person | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from(TABLES.people).select('*').eq('id', id).maybeSingle();
  if (error) return null;
  return (data as Person) ?? null;
}

/**
 * The bulk store first, then one row by primary key — see `fetchPersonDirect`
 * above for why the fallback matters. Exported so any caller resolving a
 * *known* person id (not a signed-in user's own profile — that stays in
 * `readAuth`) gets the same resilience, e.g. the invite claim flow looking up
 * the name behind an already-imported person.
 */
export async function resolvePerson(id: string): Promise<Person | undefined> {
  return getPerson(id) ?? (await fetchPersonDirect(id)) ?? undefined;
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
 * navigation. `fetchPersonDirect` gets one more, cheaper chance to resolve it
 * before this gives up and surfaces an error the caller can retry.
 */
/** A session's preview: a role, and optionally the one person in it being viewed. */
export function parseViewAs(value: string | null | undefined): { role: Role; personId: string | null } | null {
  if (!value) return null;
  const [role, personId] = value.split(':');
  if (!isRole(role)) return null;
  return { role, personId: personId || null };
}

/** The person a preview shows: the one chosen, if they still hold that role, else the role's first person. */
async function previewedPerson(view: { role: Role; personId: string | null }): Promise<Person> {
  const chosen = view.personId ? await resolvePerson(view.personId) : undefined;
  return chosen && chosen.role === view.role ? chosen : getIdentityFor(view.role);
}

/**
 * True when this request comes from an admin previewing someone else's
 * console. Cheap (no domain data): `withStore` asks it before every write, and
 * refuses the write, so nothing is ever saved in the previewed person's name.
 */
export async function isPreviewing(): Promise<boolean> {
  const store = await cookies();
  const payload = unsign<CookiePayload>(store.get(SESSION_COOKIE)?.value);
  if (!payload) return false;
  const session = await getSessionRecord(payload.sid);
  if (!session?.viewAs || session.userId !== payload.uid) return false;
  const account = await getUser(session.userId);
  return account?.role === 'admin';
}

export async function readAuth(): Promise<AuthContext | null> {
  const store = await cookies();
  const payload = unsign<CookiePayload>(store.get(SESSION_COOKIE)?.value);
  if (!payload) return null;

  const session = await getSessionRecord(payload.sid);
  if (!session || session.userId !== payload.uid) return null;

  const account = await getUser(session.userId);
  if (!account || account.status !== 'active') return null;

  const view = account.role === 'admin' ? parseViewAs(session.viewAs) : null;
  const impersonating = view !== null;
  const role: Role = view ? view.role : account.role;
  const person = view ? await previewedPerson(view) : await resolvePerson(account.personId);
  if (!person) {
    throw new Error(
      `Signed in as ${account.email}, but their profile (${account.personId}) didn't load — likely a transient database hiccup, not a real missing account. Refreshing usually resolves this.`,
    );
  }
  // A blocked person's sessions stop working at once, not at their next sign-in.
  if (!impersonating && person.blockedAt) return null;

  return { session, account, role, user: person, impersonating };
}

/** Page-level guard: sends anonymous visitors to sign-in. */
export async function requireAuth(nextPath?: string): Promise<AuthContext> {
  // Signed-in pages read the working set that the (app) layout loads — but a
  // page renders concurrently with its layout, not after it, so "the layout
  // already loaded it" was a race the page could lose, reading empty tables.
  // Waiting here joins the layout's in-flight load (each collection is still
  // fetched once per request; see loadOnce), so once this returns every
  // page can read the store safely. Only signed-in pages call requireAuth;
  // the public pages use readAuth and never pay for the full set.
  await hydrate();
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
