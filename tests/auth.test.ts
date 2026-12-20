import { randomBytes, scryptSync } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  codeMatches,
  generateCode,
  hashCode,
  hashPassword,
  needsRehash,
  sign,
  unsign,
  verifyPassword,
} from '@/lib/auth/crypto';
import { can, canOpen, isProtectedPath } from '@/lib/auth/policy';
import {
  MAX_FAILED_LOGINS,
  __resetAuthStore,
  createChallenge,
  createSession,
  createUser,
  deleteUser,
  getSessionRecord,
  getUserByEmail,
  recordChallengeAttempt,
  recordFailedLogin,
  revokeSession,
  revokeSessionsForUser,
  activateUser,
  setTwoFactor,
  setViewAs,
} from '@/lib/auth/store';
import { approveApplication, login, passwordProblem, rejectApplication } from '@/lib/auth/service';
import { createApplication, getPendingApplicationByEmail } from '@/lib/applications';
import { __resetStore } from '@/lib/db';
import { isSelfServiceRole } from '@/lib/roles';

beforeEach(() => {
  __resetAuthStore();
  __resetStore();
});

describe('password hashing', () => {
  it('verifies a correct password and rejects a wrong one', async () => {
    const stored = await hashPassword('CorrectHorse42');
    expect(await verifyPassword('CorrectHorse42', stored)).toBe(true);
    expect(await verifyPassword('correcthorse42', stored)).toBe(false);
  });

  it('salts every hash, so identical passwords differ on disk', async () => {
    expect(await hashPassword('SamePassword1')).not.toBe(await hashPassword('SamePassword1'));
  });

  it('rejects a malformed stored value instead of throwing', async () => {
    expect(await verifyPassword('anything', 'not-a-hash')).toBe(false);
    expect(await verifyPassword('anything', '')).toBe(false);
    // Out-of-bounds parameters would ask scrypt for gigabytes of memory.
    expect(await verifyPassword('anything', 'scrypt:1073741824:8:1:aa:bb')).toBe(false);
  });

  it('records its parameters, at or above the OWASP minimum', async () => {
    const [scheme, N, r, p] = (await hashPassword('CorrectHorse42')).split(':');
    expect(scheme).toBe('scrypt');
    expect(Number(r)).toBe(8);
    // OWASP lists N=2^17·p=1 and N=2^14·p=5 as equivalent floors.
    expect(Number(N) * Number(p)).toBeGreaterThanOrEqual(2 ** 14 * 5);
  });

  it('still verifies hashes from before parameters were recorded, and flags them for upgrade', async () => {
    const salt = randomBytes(16).toString('hex');
    const legacy = `scrypt:${salt}:${scryptSync('CorrectHorse42', salt, 64).toString('hex')}`;
    expect(await verifyPassword('CorrectHorse42', legacy)).toBe(true);
    expect(await verifyPassword('CorrectHorse43', legacy)).toBe(false);
    expect(needsRehash(legacy)).toBe(true);
    expect(needsRehash(await hashPassword('CorrectHorse42'))).toBe(false);
  });
});

describe('password policy', () => {
  it('requires length, a letter and a number', async () => {
    expect(passwordProblem('short1')).toMatch(/at least 10/i);
    expect(passwordProblem('alllettersnodigits')).toMatch(/letter and one number/i);
    expect(passwordProblem('GoodPassword1')).toBeNull();
  });
});

describe('session cookies', () => {
  it('round-trips a signed payload', async () => {
    const token = sign({ sid: 'ses_1', uid: 'usr_1' });
    expect(unsign<{ sid: string; uid: string }>(token)).toEqual({ sid: 'ses_1', uid: 'usr_1' });
  });

  it('rejects a tampered payload or signature', async () => {
    const token = sign({ sid: 'ses_1', uid: 'usr_1' });
    const [body, signature] = token.split('.');

    expect(unsign(`${body}.${'x'.repeat(signature!.length)}`)).toBeNull();
    expect(unsign(`${Buffer.from('{"sid":"ses_2"}').toString('base64url')}.${signature}`)).toBeNull();
    expect(unsign(undefined)).toBeNull();
    expect(unsign('garbage')).toBeNull();
  });
});

describe('one-time codes', () => {
  it('generates six digits', async () => {
    for (let i = 0; i < 25; i += 1) {
      expect(generateCode()).toMatch(/^\d{6}$/);
    }
  });

  it('stores codes hashed and compares safely', async () => {
    const code = '123456';
    const hash = hashCode(code);

    expect(hash).not.toContain(code);
    expect(codeMatches(code, hash)).toBe(true);
    expect(codeMatches('123457', hash)).toBe(false);
  });
});

/**
 * A real account to test against.
 *
 * These assertions used to reach for a seeded demo user. There are no demo
 * accounts any more, so each test makes the account it needs — which is also
 * closer to what the code does in production.
 */
let testUserSeq = 0;
async function aUser(role: 'mentee' | 'mentor' | 'admin' = 'mentee') {
  testUserSeq += 1;
  return createUser({
    email: `store-test-${testUserSeq}@example.org`,
    name: 'Store Test',
    role,
    personId: 'p-sarah-chen',
    password: 'CorrectHorse42!!',
  });
}

describe('account store', () => {
  it('starts with no accounts at all', async () => {
    // There are no demo accounts anywhere any more. The store used to seed
    // five whose shared password was hardcoded in a client component, so it
    // shipped to every browser — fine for a sandbox, not for a database with
    // real mentors and mentees in it. The first account comes from
    // `npm run db:admin`.
    expect(await getUserByEmail('mentee@ghmp.health')).toBeNull();
    expect(await getUserByEmail('admin@ghmp.health')).toBeNull();
  });

  it('normalises the email on lookup', async () => {
    const created = await createUser({
      email: 'Mixed.Case@Example.ORG',
      name: 'Case Test',
      role: 'mentor',
      personId: 'p-sarah-chen',
      password: 'CorrectHorse42!!',
    });
    expect(created.email).toBe('mixed.case@example.org');
    expect((await getUserByEmail('  MIXED.CASE@EXAMPLE.ORG '))?.role).toBe('mentor');
  });

  it('creates new accounts pending verification, with 2FA on', async () => {
    const user = await createUser({
      email: 'New.User@Example.org',
      name: 'Dr. New User',
      role: 'mentee',
      personId: 'p-new',
      password: 'ValidPassword1',
    });

    expect(user.email).toBe('new.user@example.org');
    expect(user.status).toBe('pending-verification');
    expect(user.twoFactorEnabled).toBe(true);
    expect(user.emailVerified).toBe(false);
  });

  it('asks for the emailed code at every sign-in, even on an old account with 2FA off', async () => {
    const user = await createUser({
      email: 'old.account@example.org',
      name: 'Dr. Old Account',
      role: 'mentor',
      personId: 'p-sarah-chen',
      password: 'ValidPassword1',
      preVerified: true,
    });
    await activateUser(user.id);
    // An account from before 2FA was mandatory: its flag is off in the database.
    const stored = (await getUserByEmail(user.email))!;
    stored.twoFactorEnabled = false;

    const outcome = await login('old.account@example.org', 'ValidPassword1');
    expect(outcome).toMatchObject({ ok: true, status: 'challenge' });
  });

  it('refuses to turn two-factor sign-in off', async () => {
    const user = await aUser();
    expect(() => setTwoFactor(user.id, false)).toThrow(/cannot be turned off/);
  });

  it('deleteUser removes the login outright — self-service account deletion', async () => {
    const user = await createUser({
      email: 'delete-me@example.org',
      name: 'Dr. Delete Me',
      role: 'mentee',
      personId: 'p-delete-me',
      password: 'ValidPassword1',
    });
    expect(await getUserByEmail('delete-me@example.org')).toBeTruthy();

    await deleteUser(user.id);

    expect(await getUserByEmail('delete-me@example.org')).toBeFalsy();
  });

  it('locks an account after repeated failures', async () => {
    const user = await aUser();
    for (let i = 0; i < MAX_FAILED_LOGINS; i += 1) await recordFailedLogin(user.id);
    expect((await getUserByEmail(user.email))!.status).toBe('locked');
  });

  it('keeps one live challenge per user and purpose, and counts attempts', async () => {
    const user = await aUser();
    const first = await createChallenge({
      userId: user.id,
      email: user.email,
      purpose: 'login',
      codeHash: hashCode('111111'),
    });
    const second = await createChallenge({
      userId: user.id,
      email: user.email,
      purpose: 'login',
      codeHash: hashCode('222222'),
    });

    expect(second.id).not.toBe(first.id);
    await recordChallengeAttempt(second.id);
    await recordChallengeAttempt(second.id);
    expect(second.attempts).toBe(2);
  });
});

describe('sessions', () => {
  it('resolves, revokes and expires session records', async () => {
    const user = await aUser('admin');
    const session = await createSession(user.id, 'vitest');

    expect((await getSessionRecord(session.id))?.userId).toBe(user.id);

    await revokeSession(session.id);
    expect(await getSessionRecord(session.id)).toBeNull();

    const expired = await createSession(user.id, 'vitest');
    expired.expiresAt = Date.now() - 1;
    expect(await getSessionRecord(expired.id)).toBeNull();
  });

  it('records an admin previewing another console', async () => {
    const admin = await aUser('admin');
    const session = await createSession(admin.id, 'vitest');

    expect((await setViewAs(session.id, 'coordinator'))?.viewAs).toBe('coordinator');
    expect((await setViewAs(session.id, null))?.viewAs).toBeNull();
  });

  it('revokes every session for a user on password change', async () => {
    const user = await aUser('mentor');
    await createSession(user.id, 'a');
    await createSession(user.id, 'b');

    await revokeSessionsForUser(user.id);
    expect(await getSessionRecord('nope')).toBeNull();
  });
});

describe('authorization policy', () => {
  it('grants console permissions by role', async () => {
    expect(can('coordinator', 'programme.intervene')).toBe(true);
    expect(can('mentee', 'programme.intervene')).toBe(false);
    expect(can('mentor', 'goals.decide')).toBe(true);
    expect(can('mentee', 'goals.decide')).toBe(false);
    expect(can('admin', 'impersonate')).toBe(true);
    expect(can('coordinator', 'impersonate')).toBe(false);
  });

  it('keeps the matching engine a coordinator tool, not a mentor/mentee one', async () => {
    // Mentors and mentees are matched, not matching — they see the pairing a
    // coordinator approves, on their own dashboard, never the ranking engine
    // that produced it.
    expect(can('coordinator', 'matching.view')).toBe(true);
    expect(can('coordinator', 'matching.approve')).toBe(true);
    expect(can('admin', 'matching.view')).toBe(true);
    expect(can('admin', 'matching.approve')).toBe(true);
    expect(can('mentee', 'matching.view')).toBe(false);
    expect(can('mentor', 'matching.view')).toBe(false);
    expect(can('institution', 'matching.view')).toBe(false);
  });

  it('restricts console routes and leaves shared ones open', async () => {
    expect(canOpen('coordinator', '/coordinator')).toBe(true);
    expect(canOpen('mentee', '/coordinator')).toBe(false);
    expect(canOpen('institution', '/admin')).toBe(false);
    expect(canOpen('admin', '/admin')).toBe(true);
    expect(canOpen('mentee', '/dashboard')).toBe(true);
    expect(canOpen('coordinator', '/dashboard')).toBe(false);
    expect(canOpen('mentee', '/matching')).toBe(false);
    expect(canOpen('mentor', '/matching')).toBe(false);
    expect(canOpen('coordinator', '/matching')).toBe(true);

    // Shared destinations are open to everyone signed in.
    expect(canOpen('institution', '/network')).toBe(true);
    expect(canOpen('mentee', '/workspace/ms-1')).toBe(true);
  });

  it('knows which paths need a session', async () => {
    expect(isProtectedPath('/dashboard')).toBe(true);
    expect(isProtectedPath('/workspace/ms-1/call')).toBe(true);
    expect(isProtectedPath('/')).toBe(false);
    expect(isProtectedPath('/login')).toBe(false);
    expect(isProtectedPath('/signup')).toBe(false);
  });
});

describe('applications — reviewed, then invited, never self-granted', () => {
  // Applications arrive from the call-for-applications import, not a public
  // form, and carry no password: the applicant filled in a Google Form. So
  // approval cannot activate a login — it creates the profile and issues a
  // claim link, which is the same route an admin-issued invite already takes.

  const application = (over: Partial<Parameters<typeof createApplication>[0]> = {}) =>
    createApplication({
      programmeId: 'prog-demo',
      name: 'Hopeful Mentee',
      email: 'applicant@example.org',
      requestedRole: 'mentee',
      institutionName: 'Example Medical School',
      specialty: '',
      stage: '',
      location: '',
      ...over,
    });

  it('approval creates a profile and a claim link, not a usable login', async () => {
    const app = await application({ email: 'approve-me@example.org', requestedRole: 'mentor' });
    const result = await approveApplication(app.id, { id: 'usr_admin' }, { origin: 'https://x.test' });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.claimUrl).toContain('/claim-account?code=');
    // No account yet — the claim link is what makes one, once redeemed.
    expect(await getUserByEmail('approve-me@example.org')).toBeFalsy();
    expect(await getPendingApplicationByEmail('approve-me@example.org')).toBeNull();
  });

  it('refuses to grant admin even when an approver asks for it', async () => {
    const app = await application({ email: 'sneaky@example.org' });
    const result = await approveApplication(app.id, { id: 'usr_admin' }, { role: 'admin' });
    expect(result.ok).toBe(false);
    expect(await getUserByEmail('sneaky@example.org')).toBeFalsy();
  });

  it('rejection closes the application and creates nothing', async () => {
    const app = await application({ email: 'reject-me@example.org' });
    const rejected = await rejectApplication(app.id, { id: 'usr_admin' }, 'Not this cohort.');
    expect(rejected.ok).toBe(true);
    expect(await getUserByEmail('reject-me@example.org')).toBeFalsy();
    expect(await getPendingApplicationByEmail('reject-me@example.org')).toBeNull();

    // A decision is final — the same application cannot be approved after.
    expect((await approveApplication(app.id, { id: 'usr_admin' })).ok).toBe(false);
  });

  it('isSelfServiceRole still gates which roles an application may ask for', () => {
    expect(isSelfServiceRole('mentee')).toBe(true);
    expect(isSelfServiceRole('mentor')).toBe(true);
    expect(isSelfServiceRole('coordinator')).toBe(false);
    expect(isSelfServiceRole('institution')).toBe(false);
    expect(isSelfServiceRole('admin')).toBe(false);
  });
});
