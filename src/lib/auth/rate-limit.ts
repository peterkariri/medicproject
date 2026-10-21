import { NextResponse } from 'next/server';

/**
 * Per-client rate limiting for the unauthenticated endpoints.
 *
 * The account lockout in `store.ts` protects a *single* account after five bad
 * passwords. It does nothing about the other shapes of abuse against these
 * routes, all of which need a limit keyed on the caller rather than the target:
 *
 *   - password spraying: one guess each against thousands of accounts, which
 *     never trips any individual account's lockout
 *   - lockout-as-denial-of-service: deliberately failing five logins against a
 *     known address to lock a real clinician out of the platform
 *   - signup flooding: unauthenticated account creation, which writes a row to
 *     `people` and puts the name straight into global search
 *   - mail-bombing a third party by replaying the resend/reset endpoints
 *
 * This is a fixed-window counter in memory. On a single instance that is
 * exactly right; across a horizontally scaled deployment each instance holds
 * its own window, so the effective limit is `limit × instances`. That is a
 * deliberate trade — it needs no extra infrastructure and still removes the
 * cheap automated attack. See the note in README for the Redis upgrade path
 * when the deployment actually spans instances.
 */

interface Window {
  count: number;
  resetAt: number;
}

/** Survives dev-server hot reloads, like the other in-memory stores. */
const globalBuckets = globalThis as unknown as { __ghmpRateBuckets?: Map<string, Window> };
const buckets: Map<string, Window> =
  globalBuckets.__ghmpRateBuckets ?? (globalBuckets.__ghmpRateBuckets = new Map());

/** Stops the map growing without bound on a long-lived instance. */
function sweep(now: number) {
  if (buckets.size < 5_000) return;
  for (const [key, window] of buckets) {
    if (window.resetAt <= now) buckets.delete(key);
  }
}

export interface Limit {
  /** Requests allowed per window. */
  limit: number;
  /** Window length in milliseconds. */
  windowMs: number;
}

export const LIMITS = {
  /** Password attempts: generous enough for a typo, useless for spraying. */
  login: { limit: 10, windowMs: 5 * 60_000 },
  /** Account creation is the most expensive anonymous write in the app. */
  signup: { limit: 5, windowMs: 60 * 60_000 },
  /** Anything that causes an email to be sent to an address of the caller's choosing. */
  email: { limit: 5, windowMs: 15 * 60_000 },
  /** The public contact form — sends to a fixed inbox, but still a free write + a send. */
  contact: { limit: 5, windowMs: 15 * 60_000 },
  /**
   * Bulk roster import — scoped per admin/coordinator account (see the
   * `scope` argument to `rateLimit()`), not per IP: the caller is always
   * authenticated here, so the thing worth bounding is a runaway retry loop
   * or a compromised session importing far more rows than any real cohort,
   * not a spray from many anonymous clients.
   */
  bulkImport: { limit: 10, windowMs: 60 * 60_000 },
  /** One-by-one admin-provisioned accounts — generous for real use, useless for a script. */
  adminAccount: { limit: 30, windowMs: 60 * 60_000 },
  /** Running the matching engine — a real coordinator clicks this a handful of times per session. */
  matchingRun: { limit: 30, windowMs: 60 * 60_000 },
  /**
   * The public site assistant. The only anonymous route where every request
   * is a paid model call, so it is bounded tightly enough that a script
   * cannot run up a bill, and generously enough that a real visitor asking a
   * string of follow-ups never notices.
   */
  assistant: { limit: 20, windowMs: 10 * 60_000 },
  /** Self-service profile edits — generous for a person, useless for a script. */
  profile: { limit: 30, windowMs: 10 * 60_000 },
  /** Client-side crash reports — public and unauthenticated, so capped against being turned into a webhook flood. */
  clientError: { limit: 10, windowMs: 15 * 60_000 },
  /** The anonymous page counter — a reader browsing quickly, not a script. */
  events: { limit: 300, windowMs: 10 * 60_000 },
} satisfies Record<string, Limit>;

export interface RateResult {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function consume(key: string, { limit, windowMs }: Limit, now = Date.now()): RateResult {
  sweep(now);

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterSeconds: Math.ceil(windowMs / 1000) };
  }

  existing.count += 1;
  const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));

  if (existing.count > limit) return { ok: false, remaining: 0, retryAfterSeconds };
  return { ok: true, remaining: limit - existing.count, retryAfterSeconds };
}

/**
 * Best-effort client identity.
 *
 * `x-forwarded-for` is client-controlled in general, but on Netlify and every
 * comparable host the edge rewrites it, so the left-most entry is the real
 * peer. `x-nf-client-connection-ip` is Netlify's own unspoofable header and is
 * preferred when present.
 */
export function clientKey(request: Request): string {
  const headers = request.headers;
  const netlify = headers.get('x-nf-client-connection-ip');
  if (netlify) return netlify.trim();

  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();

  return headers.get('x-real-ip')?.trim() || 'unknown';
}

export const tooManyRequests = (retryAfterSeconds: number) =>
  NextResponse.json(
    { error: 'Too many attempts. Wait a moment and try again.' },
    { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } },
  );

/**
 * Guards a route. Returns a ready-to-return 429, or null to continue.
 *
 * `scope` lets a route mix in something beyond the IP — the target email on
 * the reset endpoints, so one address cannot be mail-bombed from many peers.
 */
export function rateLimit(
  request: Request,
  limit: Limit,
  bucket: string,
  scope?: string,
): NextResponse | null {
  const key = `${bucket}:${clientKey(request)}${scope ? `:${scope.toLowerCase()}` : ''}`;
  const result = consume(key, limit);
  return result.ok ? null : tooManyRequests(result.retryAfterSeconds);
}

/** Test-only. */
export function __resetRateLimits() {
  buckets.clear();
}
