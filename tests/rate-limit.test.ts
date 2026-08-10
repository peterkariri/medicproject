import { beforeEach, describe, expect, it } from 'vitest';
import {
  LIMITS,
  __resetRateLimits,
  clientKey,
  consume,
  rateLimit,
} from '@/lib/auth/rate-limit';

/**
 * The account lockout only ever protected one account at a time. These cover
 * the abuse it cannot see: spraying across accounts, signup flooding, and
 * mail-bombing a third party through the reset endpoint.
 */

const req = (headers: Record<string, string> = {}) =>
  new Request('https://ghmp.health/api/auth/login', { method: 'POST', headers });

beforeEach(() => {
  __resetRateLimits();
});

describe('fixed-window counter', () => {
  it('allows exactly the configured number of attempts', () => {
    const limit = { limit: 3, windowMs: 60_000 };
    expect(consume('k', limit).ok).toBe(true);
    expect(consume('k', limit).ok).toBe(true);
    expect(consume('k', limit).ok).toBe(true);
    expect(consume('k', limit).ok).toBe(false);
  });

  it('counts each key independently', () => {
    const limit = { limit: 1, windowMs: 60_000 };
    expect(consume('a', limit).ok).toBe(true);
    expect(consume('b', limit).ok).toBe(true);
    expect(consume('a', limit).ok).toBe(false);
  });

  it('reopens once the window has elapsed', () => {
    const limit = { limit: 1, windowMs: 1_000 };
    const start = 1_000_000;
    expect(consume('k', limit, start).ok).toBe(true);
    expect(consume('k', limit, start + 500).ok).toBe(false);
    expect(consume('k', limit, start + 1_001).ok).toBe(true);
  });

  it('reports a retry-after that never rounds down to zero', () => {
    const limit = { limit: 1, windowMs: 5_000 };
    const start = 1_000_000;
    consume('k', limit, start);
    const denied = consume('k', limit, start + 4_999);
    expect(denied.ok).toBe(false);
    expect(denied.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });
});

describe('client identity', () => {
  it("prefers the host's unspoofable header", () => {
    expect(
      clientKey(req({ 'x-nf-client-connection-ip': '9.9.9.9', 'x-forwarded-for': '1.1.1.1' })),
    ).toBe('9.9.9.9');
  });

  it('takes the left-most forwarded address', () => {
    expect(clientKey(req({ 'x-forwarded-for': '1.1.1.1, 2.2.2.2, 3.3.3.3' }))).toBe('1.1.1.1');
  });

  it('falls back to a constant when nothing identifies the caller', () => {
    expect(clientKey(req())).toBe('unknown');
  });
});

describe('route guards', () => {
  it('stops a password spray from one client', () => {
    const client = req({ 'x-forwarded-for': '5.5.5.5' });
    for (let i = 0; i < LIMITS.login.limit; i += 1) {
      expect(rateLimit(client, LIMITS.login, 'login')).toBeNull();
    }
    const blocked = rateLimit(client, LIMITS.login, 'login');
    expect(blocked?.status).toBe(429);
    expect(blocked?.headers.get('Retry-After')).toBeTruthy();
  });

  it('does not penalise a different client', () => {
    const attacker = req({ 'x-forwarded-for': '5.5.5.5' });
    for (let i = 0; i <= LIMITS.login.limit; i += 1) rateLimit(attacker, LIMITS.login, 'login');

    const bystander = req({ 'x-forwarded-for': '6.6.6.6' });
    expect(rateLimit(bystander, LIMITS.login, 'login')).toBeNull();
  });

  it('keeps separate budgets per endpoint', () => {
    const client = req({ 'x-forwarded-for': '7.7.7.7' });
    for (let i = 0; i <= LIMITS.signup.limit; i += 1) rateLimit(client, LIMITS.signup, 'signup');

    // Exhausting signups must not lock the same person out of signing in.
    expect(rateLimit(client, LIMITS.login, 'login')).toBeNull();
  });

  it('scopes reset codes to the target address so one mailbox cannot be flooded', () => {
    const client = req({ 'x-forwarded-for': '8.8.8.8' });
    for (let i = 0; i < LIMITS.email.limit; i += 1) {
      expect(rateLimit(client, LIMITS.email, 'password-reset', 'victim@ghmp.health')).toBeNull();
    }
    expect(rateLimit(client, LIMITS.email, 'password-reset', 'victim@ghmp.health')?.status).toBe(
      429,
    );

    // A genuine reset for a different address still goes through.
    expect(rateLimit(client, LIMITS.email, 'password-reset', 'someone@ghmp.health')).toBeNull();
  });

  it('treats the target address case-insensitively', () => {
    const client = req({ 'x-forwarded-for': '4.4.4.4' });
    for (let i = 0; i < LIMITS.email.limit; i += 1) {
      rateLimit(client, LIMITS.email, 'password-reset', 'Victim@GHMP.health');
    }
    expect(rateLimit(client, LIMITS.email, 'password-reset', 'victim@ghmp.health')?.status).toBe(
      429,
    );
  });
});
