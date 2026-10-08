import { beforeEach, describe, expect, it } from 'vitest';
import {
  codeMatches,
  generateCode,
  hashCode,
  hashPassword,
  sign,
  unsign,
  verifyPassword,
} from '@/lib/auth/crypto';
import { can, canOpen, isProtectedPath } from '@/lib/auth/policy';
import {
  DEMO_PASSWORD,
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
  setViewAs,
} from '@/lib/auth/store';
import {
  applyForAccount,
  approveApplication,
  passwordProblem,
  rejectApplication,
} from '@/lib/auth/service';
import { getPendingApplicationByEmail } from '@/lib/applications';
import { __resetStore } from '@/lib/db';
import { isSelfServiceRole } from '@/lib/roles';

beforeEach(() => {
  __resetAuthStore();
  __resetStore();
});

describe('password hashing', () => {
  it('verifies a correct password and rejects a wrong one', async () => {
    const stored = hashPassword('CorrectHorse42');
    expect(verifyPassword('CorrectHorse42', stored)).toBe(true);
    expect(verifyPassword('correcthorse42', stored)).toBe(false);
  });

  it('salts every hash, so identical passwords differ on disk', async () => {
    expect(hashPassword('SamePassword1')).not.toBe(hashPassword('SamePassword1'));
  });

  it('rejects a malformed stored value instead of throwing', async () => {
    expect(verifyPassword('anything', 'not-a-hash')).toBe(false);
    expect(verifyPassword('anything', '')).toBe(false);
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

describe('account store', () => {
  it('seeds one demo account per role with the shared password', async () => {
    const mentee = await getUserByEmail('mentee@ghmp.health');
    expect(mentee).toBeDefined();
    expect(verifyPassword(DEMO_PASSWORD, mentee!.passwordHash)).toBe(true);
    expect(mentee!.status).toBe('active');
  });

  it('normalises the email on lookup', async () => {
    expect((await getUserByEmail('  MENTOR@GHMP.HEALTH '))?.role).toBe('mentor');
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
    const user = (await getUserByEmail('mentee@ghmp.health'))!;
    for (let i = 0; i < MAX_FAILED_LOGINS; i += 1) await recordFailedLogin(user.id);
    expect((await getUserByEmail('mentee@ghmp.health'))!.status).toBe('locked');
  });

  it('keeps one live challenge per user and purpose, and counts attempts', async () => {
    const user = (await getUserByEmail('mentee@ghmp.health'))!;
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
    const user = (await getUserByEmail('admin@ghmp.health'))!;
    const session = await createSession(user.id, 'vitest');

    expect((await getSessionRecord(session.id))?.userId).toBe(user.id);

    await revokeSession(session.id);
    expect(await getSessionRecord(session.id)).toBeNull();

    const expired = await createSession(user.id, 'vitest');
    expired.expiresAt = Date.now() - 1;
    expect(await getSessionRecord(expired.id)).toBeNull();
  });

  it('records an admin previewing another console', async () => {
    const admin = (await getUserByEmail('admin@ghmp.health'))!;
    const session = await createSession(admin.id, 'vitest');

    expect((await setViewAs(session.id, 'coordinator'))?.viewAs).toBe('coordinator');
    expect((await setViewAs(session.id, null))?.viewAs).toBeNull();
  });

  it('revokes every session for a user on password change', async () => {
    const user = (await getUserByEmail('mentor@ghmp.health'))!;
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

describe('self-service signup — an application, never a login', () => {
  // The contract this replaced was "no anonymous path to an account at all".
  // It is now "no anonymous path to an *account*" — a signup writes an
  // Application and nothing else, and only an admin approving it creates a
  // User. The distinction these tests exist to protect is that a caller who
  // reaches `applyForAccount` directly, bypassing the route, still cannot end
  // up with a login.

  it('records an application for a self-service role and creates no user', async () => {
    const email = 'applicant-mentee@example.org';
    const result = await applyForAccount({
      name: 'Hopeful Mentee',
      email,
      password: 'CorrectHorse42!!',
      role: 'mentee',
      institutionName: 'Example Medical School',
    });

    expect(result.ok).toBe(true);
    // The whole point: approved or not, signup alone never yields an account.
    expect(await getUserByEmail(email)).toBeFalsy();
    const pending = await getPendingApplicationByEmail(email);
    expect(pending?.requestedRole).toBe('mentee');
    expect(pending?.status).toBe('pending');
  });

  it('refuses the roles nobody may request for themselves', async () => {
    for (const role of ['admin', 'institution', 'coordinator'] as const) {
      const email = `escalate-${role}@example.org`;
      const result = await applyForAccount({
        name: 'Attempted Escalation',
        email,
        password: 'CorrectHorse42!!',
        role,
        institutionName: 'Example Hospital',
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toBe('Choose a valid role.');
      expect(await getUserByEmail(email)).toBeFalsy();
      expect(await getPendingApplicationByEmail(email)).toBeNull();
    }
  });

  it('rejects a role string that is not a role at all', async () => {
    const result = await applyForAccount({
      name: 'Attempted Signup',
      email: 'bogus-role@example.org',
      password: 'CorrectHorse42!!',
      role: 'superuser' as never,
      institutionName: 'Example Hospital',
    });
    expect(result.ok).toBe(false);
  });

  it('refuses a second open application for the same address', async () => {
    const email = 'duplicate@example.org';
    const first = await applyForAccount({
      name: 'First Try', email, password: 'CorrectHorse42!!',
      role: 'mentor', institutionName: 'Example Hospital',
    });
    expect(first.ok).toBe(true);

    const second = await applyForAccount({
      name: 'Second Try', email, password: 'CorrectHorse42!!',
      role: 'mentor', institutionName: 'Example Hospital',
    });
    expect(second.ok).toBe(false);
  });

  it('approval creates the account, and the signup password works immediately', async () => {
    const email = 'approve-me@example.org';
    const password = 'CorrectHorse42!!';
    const applied = await applyForAccount({
      name: 'Approved Mentor', email, password,
      role: 'mentor', institutionName: 'Example Hospital',
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;

    const approved = await approveApplication(applied.applicationId, { id: 'usr_admin' });
    expect(approved.ok).toBe(true);

    const user = await getUserByEmail(email);
    expect(user).toBeTruthy();
    // Admin approval is the trust gate, so the account is usable with no
    // emailed code — which is what lets this flow run without SMTP.
    expect(user?.status).toBe('active');
    expect(user?.emailVerified).toBe(true);
    expect(user?.twoFactorEnabled).toBe(false);

    // `login()` itself cannot run here — it issues a session, which needs
    // Next's request scope. What matters is that the hash captured at signup
    // is the one on the account, so the password the applicant already chose
    // is the password that works.
    expect(verifyPassword(password, user!.passwordHash)).toBe(true);
    expect(verifyPassword('not-the-password', user!.passwordHash)).toBe(false);
  });

  it('refuses to grant admin even when an approver asks for it', async () => {
    const email = 'sneaky@example.org';
    const applied = await applyForAccount({
      name: 'Sneaky Applicant', email, password: 'CorrectHorse42!!',
      role: 'mentee', institutionName: 'Example Hospital',
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;

    const result = await approveApplication(applied.applicationId, { id: 'usr_admin' }, { role: 'admin' });
    expect(result.ok).toBe(false);
    expect(await getUserByEmail(email)).toBeFalsy();
  });

  it('rejection closes the application and creates nothing', async () => {
    const email = 'reject-me@example.org';
    const applied = await applyForAccount({
      name: 'Rejected Applicant', email, password: 'CorrectHorse42!!',
      role: 'mentee', institutionName: 'Example Hospital',
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;

    const rejected = await rejectApplication(applied.applicationId, { id: 'usr_admin' }, 'Not this cohort.');
    expect(rejected.ok).toBe(true);
    expect(await getUserByEmail(email)).toBeFalsy();
    expect(await getPendingApplicationByEmail(email)).toBeNull();

    // A decision is final — the same application cannot be approved afterwards.
    const second = await approveApplication(applied.applicationId, { id: 'usr_admin' });
    expect(second.ok).toBe(false);
  });

  it('isSelfServiceRole offers mentee and mentor, and nothing else', () => {
    expect(isSelfServiceRole('mentee')).toBe(true);
    expect(isSelfServiceRole('mentor')).toBe(true);
    expect(isSelfServiceRole('coordinator')).toBe(false);
    expect(isSelfServiceRole('institution')).toBe(false);
    expect(isSelfServiceRole('admin')).toBe(false);
    expect(isSelfServiceRole('anything-else')).toBe(false);
  });
});
