import { randomBytes, scryptSync } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Starting a session sets a cookie, which needs a live request; everything
// before that point is what's under test here.
vi.mock('@/lib/auth/session', () => ({
  startSession: vi.fn(async () => {}),
  resolvePerson: vi.fn(),
}));

import { needsRehash } from '@/lib/auth/crypto';
import { login } from '@/lib/auth/service';
import { __resetAuthStore, createUser, getUserByEmail } from '@/lib/auth/store';
import { __resetStore } from '@/lib/db';

/** A hash in the pre-parameter format, made with Node's default scrypt cost. */
function legacyHash(password: string) {
  const salt = randomBytes(16).toString('hex');
  return `scrypt:${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

beforeEach(() => {
  __resetAuthStore();
  __resetStore();
});

describe('sign-in', () => {
  it('upgrades a legacy hash to the current parameters on a correct password', async () => {
    await createUser({
      email: 'legacy@example.org',
      name: 'Legacy',
      role: 'mentor',
      personId: 'p-sarah-chen',
      passwordHash: legacyHash('CorrectHorse42'),
      preVerified: true,
    });

    expect((await login('legacy@example.org', 'CorrectHorse42')).ok).toBe(true);
    const after = await getUserByEmail('legacy@example.org');
    expect(needsRehash(after!.passwordHash)).toBe(false);
    // And the upgraded hash still opens the account.
    expect((await login('legacy@example.org', 'CorrectHorse42')).ok).toBe(true);
  });

  it('leaves the hash alone on a wrong password', async () => {
    const hash = legacyHash('CorrectHorse42');
    await createUser({
      email: 'wrong@example.org',
      name: 'Wrong',
      role: 'mentor',
      personId: 'p-sarah-chen',
      passwordHash: hash,
      preVerified: true,
    });

    expect((await login('wrong@example.org', 'CorrectHorse43')).ok).toBe(false);
    expect((await getUserByEmail('wrong@example.org'))!.passwordHash).toBe(hash);
  });

  it('never activates an unverified account while upgrading its hash', async () => {
    await createUser({
      email: 'pending@example.org',
      name: 'Pending',
      role: 'mentee',
      personId: 'p-sarah-chen',
      passwordHash: legacyHash('CorrectHorse42'),
    });

    const outcome = await login('pending@example.org', 'CorrectHorse42');
    expect(outcome.ok && outcome.status).toBe('challenge');
    const after = await getUserByEmail('pending@example.org');
    expect(after!.status).toBe('pending-verification');
    expect(after!.emailVerified).toBe(false);
  });

  it('answers an unknown address exactly like a wrong password', async () => {
    const outcome = await login('nobody@example.org', 'CorrectHorse42');
    expect(outcome).toEqual({ ok: false, error: 'Email or password is incorrect.', code: 'invalid' });
  });
});
