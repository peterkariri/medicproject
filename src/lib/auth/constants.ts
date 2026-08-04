/**
 * Auth constants with no Node dependencies.
 *
 * The middleware runs on the Edge runtime, so anything it imports must stay
 * free of `node:crypto` — hence this tiny module sitting below `session.ts`.
 */
export const SESSION_COOKIE = 'ghmp-session';
