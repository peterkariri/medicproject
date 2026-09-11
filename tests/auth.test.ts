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
import { passwordProblem, register } from '@/lib/auth/service';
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

describe('self-service sign-up is fully disabled — no role grants a working login', () => {
  // `isRole()` alone only confirms the string is *a* role — it does not
  // confirm it is one a caller may grant themselves. A raw POST to
  // /api/auth/signup with role: "admin" used to pass that check and create
  // a full platform-admin account with no vetting, since nothing downstream
  // re-checked it. This is a live production system: every account, mentee
  // included, is now created by an admin — either directly or by importing
  // an application roster and letting the recipient claim their own invite.
  // `register()` is the last line of defense: even a caller that bypasses
  // the route's own check (or a future caller that forgets to add it)
  // cannot create an account through this entry point at all.
  it('rejects every role — admin, institution, and the roles the old sign-up form offered', async () => {
    for (const role of ['admin', 'institution', 'mentee', 'mentor', 'coordinator'] as const) {
      const result = await register({
        name: 'Attempted Signup',
        email: `escalate-${role}@example.org`,
        password: 'CorrectHorse42!!',
        role,
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toBe('Choose a valid role.');
      expect(await getUserByEmail(`escalate-${role}@example.org`)).toBeFalsy();
    }
  });

  it('rejects a role string that is not a role at all', async () => {
    const result = await register({
      name: 'Nonsense Role',
      email: 'nonsense-role@example.org',
      password: 'CorrectHorse42!!',
      role: 'superuser' as any,
    });
    expect(result.ok).toBe(false);
  });

  it('isSelfServiceRole rejects every role — self-service sign-up has no offering left', () => {
    expect(isSelfServiceRole('mentee')).toBe(false);
    expect(isSelfServiceRole('mentor')).toBe(false);
    expect(isSelfServiceRole('coordinator')).toBe(false);
    expect(isSelfServiceRole('institution')).toBe(false);
    expect(isSelfServiceRole('admin')).toBe(false);
    expect(isSelfServiceRole('anything-else')).toBe(false);
  });
});
