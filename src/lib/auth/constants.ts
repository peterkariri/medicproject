/**
 * Auth constants with no Node dependencies.
 *
 * The middleware runs on the Edge runtime, so anything it imports must stay
 * free of `node:crypto` — hence this tiny module sitting below `session.ts`.
 */
export const SESSION_COOKIE = 'ghmp-session';

/**
 * "This browser has a session" — readable by page scripts, unlike the
 * HttpOnly session cookie, so the public header can offer "Open dashboard"
 * without the server rendering every public page per visitor. It grants
 * nothing: it holds no session id, and everything behind the dashboard link
 * still checks the real session. A stale or forged hint just means a
 * redirect to sign-in.
 */
export const SIGNED_IN_HINT_COOKIE = 'ghmp-signed-in';

/**
 * A session dies after this long with no request against it. The server is
 * the authority — `getSessionRecord` in `auth/store.ts` enforces it on every
 * authenticated request regardless of what the client does. `SessionIdleGuard`
 * imports this same constant so the client-side warning matches the deadline
 * that actually signs the user out, instead of a second number that could
 * drift from it.
 */
export const IDLE_TIMEOUT_MS = 20 * 60_000;

/**
 * ...or this long after login, whichever comes first — activity cannot keep
 * a session alive forever. Here rather than in store.ts so the middleware can
 * give the signed-in hint the same lifetime as the session cookie.
 */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60_000;
