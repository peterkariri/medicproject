import { TABLES, assertOk, supabase } from '../supabase';
import { hashPassword, randomId } from './crypto';
import { IDLE_TIMEOUT_MS } from './constants';
import { getIdentityFor } from '../db';
import { ROLES, type Role } from '../types';

/**
 * Account store.
 *
 * Accounts are kept separate from the domain `Person` records: a `Person` is the
 * clinician profile the product renders, a `User` is the credential that signs
 * in and owns a session.
 *
 * Unlike the domain data — which is snapshotted per request by `hydrate()` —
 * these reads go straight to Postgres. A session created on one serverless
 * instance has to be visible to the very next request on another, so there is
 * no snapshot to go stale. Without Supabase credentials everything falls back
 * to the seeded in-memory arrays.
 */

export type AccountStatus = 'active' | 'pending-verification' | 'locked';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  /** Domain profile this account signs in as. */
  personId: string;
  passwordHash: string;
  status: AccountStatus;
  twoFactorEnabled: boolean;
  emailVerified: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  failedLogins: number;
}

export type ChallengePurpose = 'login' | 'signup' | 'reset';

export interface Challenge {
  id: string;
  userId: string;
  email: string;
  purpose: ChallengePurpose;
  codeHash: string;
  expiresAt: number;
  sentAt: number;
  attempts: number;
  consumed: boolean;
}

export interface SessionRecord {
  id: string;
  userId: string;
  createdAt: string;
  expiresAt: number;
  userAgent: string | null;
  /** Admins may view another console; the underlying account never changes. */
  viewAs: Role | null;
}

interface AuthStore {
  users: User[];
  challenges: Challenge[];
  sessions: SessionRecord[];
}

/** Demo credentials, documented in the README and on the sign-in screen. */
export const DEMO_PASSWORD = 'GhmpDemo!2025';

export const DEMO_EMAILS: Record<Role, string> = {
  mentee: 'mentee@ghmp.health',
  mentor: 'mentor@ghmp.health',
  coordinator: 'coordinator@ghmp.health',
  institution: 'institution@ghmp.health',
  admin: 'admin@ghmp.health',
};

/** The five demo accounts, used by the in-memory fallback and the seed script. */
export function demoUsers(): User[] {
  const passwordHash = hashPassword(DEMO_PASSWORD);
  return ROLES.map((role) => {
    const person = getIdentityFor(role);
    return {
      id: `usr_${role}`,
      email: DEMO_EMAILS[role],
      name: person.name,
      role,
      personId: person.id,
      passwordHash,
      status: 'active' as AccountStatus,
      // Demo accounts skip the emailed code so the product can be explored
      // without configuring SMTP; real signups always get a code.
      twoFactorEnabled: false,
      emailVerified: true,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
      failedLogins: 0,
    };
  });
}

const createAuthStore = (): AuthStore => ({
  users: supabase ? [] : demoUsers(),
  challenges: [],
  sessions: [],
});

const globalAuth = globalThis as unknown as { __ghmpAuth?: AuthStore };
const store: AuthStore = globalAuth.__ghmpAuth ?? (globalAuth.__ghmpAuth = createAuthStore());

const normalise = (email: string) => email.trim().toLowerCase();

/* -------------------------------------------------------------------------- */
/* Users                                                                       */
/* -------------------------------------------------------------------------- */

export async function getUsers(): Promise<User[]> {
  if (!supabase) return store.users;
  const { data, error } = await supabase.from(TABLES.users).select('*');
  assertOk('users', error);
  return (data ?? []) as User[];
}

export async function getUser(id: string): Promise<User | null> {
  if (supabase) {
    // The in-memory demoUsers() fallback below is only safe when there is no
    // database at all: every write (patchUser, createSession) goes through
    // the very same in-memory store, so a synthetic id stays resolvable.
    // Once Supabase is configured, patchUser()/createSession() write straight
    // to Postgres — a synthetic id was never inserted there, and sessions.userId
    // has a foreign key to users(id), so "not found → pretend anyway" doesn't
    // degrade gracefully, it throws on the very next write (an uncaught FK
    // violation that used to crash the whole login request with a bare 500).
    // "Not in Postgres" has to mean "not found," same as before this fallback
    // existed — the fix for an unseeded demo account is seeding it, not a
    // pretend account that can't survive its own login flow.
    const { data, error } = await supabase.from(TABLES.users).select('*').eq('id', id).maybeSingle();
    assertOk('users', error);
    return (data as User) ?? null;
  }
  return store.users.find((u) => u.id === id) ?? demoUsers().find((u) => u.id === id) ?? null;
}

export async function getUserByEmail(email: string): Promise<User | null> {
  const key = normalise(email);
  if (supabase) {
    // See getUser() above for why this doesn't fall back to demoUsers() when
    // Supabase is configured.
    const { data, error } = await supabase
      .from(TABLES.users)
      .select('*')
      .eq('email', key)
      .maybeSingle();
    assertOk('users', error);
    return (data as User) ?? null;
  }
  return store.users.find((u) => u.email === key) ?? demoUsers().find((u) => u.email === key) ?? null;
}

export async function createUser(input: {
  email: string;
  name: string;
  role: Role;
  personId: string;
  /** Plaintext, hashed here. Supply this or `passwordHash`, not both. */
  password?: string;
  /**
   * An already-hashed password, for an approved application that captured it
   * at signup. The plaintext is never held anywhere, so it cannot be re-hashed
   * at approval time.
   */
  passwordHash?: string;
  /**
   * Set when a human has already vetted this account — an admin approving an
   * application. Approval is the trust gate that the emailed code provides
   * everywhere else, so the account starts usable and 2FA starts off, which is
   * what lets the whole flow run with no SMTP configured.
   *
   * Once mail is configured, new accounts should get 2FA on by default again
   * and this should mean "skip email verification" only.
   */
  preVerified?: boolean;
}): Promise<User> {
  const passwordHash =
    input.passwordHash ?? (input.password !== undefined ? hashPassword(input.password) : null);
  if (!passwordHash) {
    throw new Error('createUser requires either `password` or `passwordHash`.');
  }

  const user: User = {
    id: randomId('usr'),
    email: normalise(input.email),
    name: input.name.trim(),
    role: input.role,
    personId: input.personId,
    passwordHash,
    status: input.preVerified ? 'active' : 'pending-verification',
    twoFactorEnabled: !input.preVerified,
    emailVerified: Boolean(input.preVerified),
    createdAt: new Date().toISOString(),
    lastLoginAt: null,
    failedLogins: 0,
  };

  if (supabase) {
    const { error } = await supabase.from(TABLES.users).insert(user);
    assertOk('users', error);
  } else {
    store.users.push(user);
  }
  return user;
}

async function patchUser(id: string, patch: Partial<User>): Promise<User | null> {
  if (!supabase) {
    const user = store.users.find((u) => u.id === id);
    if (!user) return null;
    Object.assign(user, patch);
    return user;
  }

  const { data, error } = await supabase
    .from(TABLES.users)
    .update(patch)
    .eq('id', id)
    .select()
    .maybeSingle();
  assertOk('users', error);
  return (data as User) ?? null;
}

export const activateUser = (userId: string) =>
  patchUser(userId, { status: 'active', emailVerified: true, failedLogins: 0 });

export const updatePassword = (userId: string, password: string) =>
  patchUser(userId, { passwordHash: hashPassword(password), failedLogins: 0, status: 'active' });

export const setTwoFactor = (userId: string, enabled: boolean) =>
  patchUser(userId, { twoFactorEnabled: enabled });

/**
 * Permanently removes the login — the credential itself, not the person's
 * mentorship history. Called by self-service account deletion; the caller is
 * responsible for anonymizing the linked `Person` row separately, since that
 * decision (keep the pairing history readable to the other party vs. erase
 * everything) belongs with the domain model, not the auth store.
 */
export async function deleteUser(id: string): Promise<void> {
  if (!supabase) {
    store.users = store.users.filter((u) => u.id !== id);
    return;
  }
  const { error } = await supabase.from(TABLES.users).delete().eq('id', id);
  assertOk('users', error);
}

/** Five consecutive failures locks the account until a password reset. */
export const MAX_FAILED_LOGINS = 5;

export async function recordFailedLogin(userId: string): Promise<User | null> {
  const user = await getUser(userId);
  if (!user) return null;

  const failedLogins = user.failedLogins + 1;
  return patchUser(userId, {
    failedLogins,
    ...(failedLogins >= MAX_FAILED_LOGINS ? { status: 'locked' as AccountStatus } : {}),
  });
}

export const recordSuccessfulLogin = (userId: string) =>
  patchUser(userId, { failedLogins: 0, lastLoginAt: new Date().toISOString() });

/* -------------------------------------------------------------------------- */
/* Two-factor challenges                                                       */
/* -------------------------------------------------------------------------- */

export const CODE_TTL_MS = 10 * 60_000;
export const RESEND_COOLDOWN_MS = 45_000;
export const MAX_CODE_ATTEMPTS = 5;

export async function createChallenge(input: {
  userId: string;
  email: string;
  purpose: ChallengePurpose;
  codeHash: string;
}): Promise<Challenge> {
  const challenge: Challenge = {
    id: randomId('chl'),
    userId: input.userId,
    email: input.email,
    purpose: input.purpose,
    codeHash: input.codeHash,
    expiresAt: Date.now() + CODE_TTL_MS,
    sentAt: Date.now(),
    attempts: 0,
    consumed: false,
  };

  if (supabase) {
    // Only one live challenge per user and purpose.
    const cleared = await supabase
      .from(TABLES.challenges)
      .delete()
      .match({ userId: input.userId, purpose: input.purpose });
    assertOk('challenges', cleared.error);

    const { error } = await supabase.from(TABLES.challenges).insert(challenge);
    assertOk('challenges', error);
  } else {
    store.challenges = store.challenges.filter(
      (c) => !(c.userId === input.userId && c.purpose === input.purpose),
    );
    store.challenges.push(challenge);
  }
  return challenge;
}

export async function getChallenge(id: string): Promise<Challenge | null> {
  if (!supabase) return store.challenges.find((c) => c.id === id) ?? null;
  const { data, error } = await supabase
    .from(TABLES.challenges)
    .select('*')
    .eq('id', id)
    .maybeSingle();
  assertOk('challenges', error);
  return (data as Challenge) ?? null;
}

async function patchChallenge(id: string, patch: Partial<Challenge>): Promise<Challenge | null> {
  if (!supabase) {
    const challenge = store.challenges.find((c) => c.id === id);
    if (!challenge) return null;
    Object.assign(challenge, patch);
    return challenge;
  }

  const { data, error } = await supabase
    .from(TABLES.challenges)
    .update(patch)
    .eq('id', id)
    .select()
    .maybeSingle();
  assertOk('challenges', error);
  return (data as Challenge) ?? null;
}

export const refreshChallenge = (id: string, codeHash: string) =>
  patchChallenge(id, {
    codeHash,
    expiresAt: Date.now() + CODE_TTL_MS,
    sentAt: Date.now(),
    attempts: 0,
  });

export const consumeChallenge = (id: string) => patchChallenge(id, { consumed: true });

export async function recordChallengeAttempt(id: string): Promise<Challenge | null> {
  const challenge = await getChallenge(id);
  if (!challenge) return null;
  return patchChallenge(id, { attempts: challenge.attempts + 1 });
}

/* -------------------------------------------------------------------------- */
/* Sessions                                                                    */
/* -------------------------------------------------------------------------- */

/** ...or this long after login, whichever comes first — activity cannot keep it alive forever. */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60_000;
/** Below this, a lookup re-persists the extended deadline; above it, it just reads. */
const TOUCH_THROTTLE_MS = 60_000;

/** The idle-timeout deadline for a session, capped by its absolute lifetime. */
function slidingExpiry(createdAtIso: string, now = Date.now()): number {
  return Math.min(now + IDLE_TIMEOUT_MS, new Date(createdAtIso).getTime() + SESSION_TTL_MS);
}

export async function createSession(
  userId: string,
  userAgent: string | null,
): Promise<SessionRecord> {
  const createdAt = new Date().toISOString();
  const session: SessionRecord = {
    id: randomId('ses'),
    userId,
    createdAt,
    expiresAt: slidingExpiry(createdAt),
    userAgent,
    viewAs: null,
  };

  if (supabase) {
    const { error } = await supabase.from(TABLES.sessions).insert(session);
    assertOk('sessions', error);
  } else {
    store.sessions.push(session);
  }
  return session;
}

async function touchSession(id: string, expiresAt: number): Promise<SessionRecord | null> {
  if (!supabase) {
    const session = store.sessions.find((s) => s.id === id);
    if (!session) return null;
    session.expiresAt = expiresAt;
    return session;
  }
  const { data, error } = await supabase
    .from(TABLES.sessions)
    .update({ expiresAt })
    .eq('id', id)
    .select()
    .maybeSingle();
  assertOk('sessions', error);
  return (data as SessionRecord) ?? null;
}

/**
 * Reads a session and, if it is still alive, counts the read itself as
 * activity: the idle deadline slides forward by `IDLE_TIMEOUT_MS`, capped at
 * `SESSION_TTL_MS` since login. Every authenticated page load and API call
 * goes through this, so 20 minutes with no request of any kind — not 20
 * minutes on one page — is what actually signs someone out.
 *
 * The write-back is throttled: a burst of requests in the same page load
 * would otherwise persist the extension on every one of them.
 */
export async function getSessionRecord(id: string): Promise<SessionRecord | null> {
  let session: SessionRecord | null;

  if (!supabase) {
    session = store.sessions.find((s) => s.id === id) ?? null;
  } else {
    const { data, error } = await supabase
      .from(TABLES.sessions)
      .select('*')
      .eq('id', id)
      .maybeSingle();
    assertOk('sessions', error);
    session = (data as SessionRecord) ?? null;
  }

  if (!session) return null;
  const now = Date.now();
  if (Number(session.expiresAt) < now) {
    await revokeSession(session.id);
    return null;
  }

  const refreshed = slidingExpiry(session.createdAt, now);
  if (refreshed - Number(session.expiresAt) > TOUCH_THROTTLE_MS) {
    session = (await touchSession(session.id, refreshed)) ?? session;
  }

  return session;
}

export async function revokeSession(id: string): Promise<void> {
  if (!supabase) {
    store.sessions = store.sessions.filter((s) => s.id !== id);
    return;
  }
  const { error } = await supabase.from(TABLES.sessions).delete().eq('id', id);
  assertOk('sessions', error);
}

export async function revokeSessionsForUser(userId: string): Promise<void> {
  if (!supabase) {
    store.sessions = store.sessions.filter((s) => s.userId !== userId);
    return;
  }
  const { error } = await supabase.from(TABLES.sessions).delete().eq('userId', userId);
  assertOk('sessions', error);
}

export async function setViewAs(sessionId: string, role: Role | null): Promise<SessionRecord | null> {
  const session = await getSessionRecord(sessionId);
  if (!session) return null;

  if (!supabase) {
    session.viewAs = role;
    return session;
  }

  const { data, error } = await supabase
    .from(TABLES.sessions)
    .update({ viewAs: role })
    .eq('id', sessionId)
    .select()
    .maybeSingle();
  assertOk('sessions', error);
  return (data as SessionRecord) ?? null;
}

export async function getSessionsForUser(userId: string): Promise<SessionRecord[]> {
  if (!supabase) return store.sessions.filter((s) => s.userId === userId);
  const { data, error } = await supabase
    .from(TABLES.sessions)
    .select('*')
    .eq('userId', userId)
    .order('createdAt', { ascending: false });
  assertOk('sessions', error);
  return (data ?? []) as SessionRecord[];
}

/** Test-only. */
export function __resetAuthStore() {
  globalAuth.__ghmpAuth = createAuthStore();
  Object.assign(store, globalAuth.__ghmpAuth);
}
