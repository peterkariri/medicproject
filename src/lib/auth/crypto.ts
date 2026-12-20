import { createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';

/**
 * Password, token and one-time-code primitives.
 *
 * Everything here uses Node's built-in crypto: scrypt for passwords, HMAC for
 * session signatures. No secret is ever compared with `===` — every check goes
 * through `timingSafeEqual`.
 */

type ScryptParams = { N: number; r: number; p: number };

/**
 * OWASP's scrypt minimum, in its low-memory form. N=2^14, r=8, p=5 gives the
 * same resistance as N=2^17, p=1, at 16 MiB per hash instead of 128 MiB — so a
 * burst of logins can't exhaust a small server's memory.
 */
const CURRENT: ScryptParams = { N: 16_384, r: 8, p: 5 };

/**
 * Node's defaults, which every hash written before parameters were recorded
 * used — five times under the OWASP minimum. Still verified, and upgraded to
 * CURRENT at that account's next sign-in (see needsRehash).
 */
const LEGACY: ScryptParams = { N: 16_384, r: 8, p: 1 };

const KEYLEN = 64;

/**
 * Async on purpose: scrypt runs on libuv's thread pool, so a login hashing for
 * a quarter of a second no longer freezes every other request on the server.
 */
function derive(password: string, salt: string, { N, r, p }: ScryptParams): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, KEYLEN, { N, r, p, maxmem: 64 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(key),
    ),
  );
}

/**
 * `scrypt:N:r:p:salt:digest` — the parameters travel with the hash, so they
 * can be raised later without breaking a single existing password. The older
 * `scrypt:salt:digest` form is read as LEGACY.
 */
function parse(stored: string): { params: ScryptParams; salt: string; digest: string } | null {
  const parts = stored.split(':');
  if (parts[0] !== 'scrypt') return null;
  if (parts.length === 3 && parts[1] && parts[2]) {
    return { params: LEGACY, salt: parts[1], digest: parts[2] };
  }
  if (parts.length === 6 && parts[4] && parts[5]) {
    const [N, r, p] = parts.slice(1, 4).map(Number) as [number, number, number];
    // Bounds keep a corrupted row from asking for gigabytes of memory.
    const sane = Number.isInteger(N) && N > 1 && N <= 2 ** 20 && (N & (N - 1)) === 0 &&
      Number.isInteger(r) && r >= 1 && r <= 32 && Number.isInteger(p) && p >= 1 && p <= 16;
    return sane ? { params: { N, r, p }, salt: parts[4], digest: parts[5] } : null;
  }
  return null;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = await derive(password, salt, CURRENT);
  return `scrypt:${CURRENT.N}:${CURRENT.r}:${CURRENT.p}:${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parsed = parse(stored);
  if (!parsed) return false;
  const expected = Buffer.from(parsed.digest, 'hex');
  if (expected.length !== KEYLEN) return false;
  return timingSafeEqual(await derive(password, parsed.salt, parsed.params), expected);
}

/** True when a hash was made with weaker parameters than today's. */
export function needsRehash(stored: string): boolean {
  const params = parse(stored)?.params;
  return !params || params.N !== CURRENT.N || params.r !== CURRENT.r || params.p !== CURRENT.p;
}

let decoy: Promise<string> | null = null;

/**
 * A full password check against a throwaway hash, for a sign-in to an address
 * with no account. Without it that answer comes back instantly while a real
 * account takes a hash's worth of time — and the difference tells anyone
 * timing the responses which addresses are registered.
 */
export async function decoyPasswordCheck(password: string): Promise<void> {
  decoy ??= hashPassword(randomBytes(16).toString('hex'));
  await verifyPassword(password, await decoy);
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

/** A keyed hash of `value`, for names that must not be guessable (video rooms). */
export function keyedName(value: string, purpose: string): string {
  return createHmac('sha256', sessionSecret()).update(`${purpose}:${value}`).digest('hex');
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
