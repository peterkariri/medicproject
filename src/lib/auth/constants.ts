/**
 * Auth constants with no Node dependencies.
 *
 * The middleware runs on the Edge runtime, so anything it imports must stay
 * free of `node:crypto` — hence this tiny module sitting below `session.ts`.
 */
export const SESSION_COOKIE = 'ghmp-session';

/**
 * A session dies after this long with no request against it. The server is
 * the authority — `getSessionRecord` in `auth/store.ts` enforces it on every
 * authenticated request regardless of what the client does. `SessionIdleGuard`
 * imports this same constant so the client-side warning matches the deadline
 * that actually signs the user out, instead of a second number that could
 * drift from it.
 */
export const IDLE_TIMEOUT_MS = 20 * 60_000;
