import { createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';

/**
 * Password, token and one-time-code primitives.
 *
 * Everything here uses Node's built-in crypto: scrypt for passwords, HMAC for
 * session signatures. No secret is ever compared with `===` — every check goes
 * through `timingSafeEqual`.
 */

const SCRYPT_KEYLEN = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, digest] = stored.split(':');
  if (scheme !== 'scrypt' || !salt || !digest) return false;

  const derived = scryptSync(password, salt, SCRYPT_KEYLEN);
  const expected = Buffer.from(digest, 'hex');
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

/**
 * Secret for signing session cookies. A development fallback keeps the app
 * runnable out of the box; production deployments must set SESSION_SECRET.
 */
function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET must be set (32+ random characters) in production.');
  }
  return 'ghmp-development-session-secret-do-not-use-in-production';
}

const b64url = (input: Buffer | string) =>
  Buffer.from(input).toString('base64url');

export function sign(payload: object): string {
  const body = b64url(JSON.stringify(payload));
  const signature = createHmac('sha256', sessionSecret()).update(body).digest('base64url');
  return `${body}.${signature}`;
}

export function unsign<T>(token: string | undefined): T | null {
  if (!token) return null;
  const [body, signature] = token.split('.');
  if (!body || !signature) return null;

  const expected = createHmac('sha256', sessionSecret()).update(body).digest('base64url');
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

/** Six-digit, zero-padded, uniformly distributed one-time code. */
export function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

/** Codes are stored hashed, so a store dump never leaks a live code. */
export function hashCode(code: string): string {
  return createHmac('sha256', sessionSecret()).update(code).digest('hex');
}

export function codeMatches(code: string, hash: string): boolean {
  const a = Buffer.from(hashCode(code));
  const b = Buffer.from(hash);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const randomId = (prefix: string) => `${prefix}_${randomBytes(9).toString('base64url')}`;
