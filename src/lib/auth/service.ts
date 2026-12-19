import { createPerson, getPerson } from '../db';
import { DEMO_PROGRAMME_ID } from '../seed';
import { isSelfServiceRole } from '../roles';
import { getApplication, markApplicationReviewed } from '../applications';
import { createInvite, getInviteByCode, inviteStatus, isInviteRole, markInviteAccepted } from '../invites';
import { isSupabaseConfigured } from '../supabase';
import type { Role, Specialty } from '../types';
import {
  codeMatches,
  decoyPasswordCheck,
  generateCode,
  hashCode,
  hashPassword,
  needsRehash,
  verifyPassword,
} from './crypto';
import { inviteEmail, mailerConfigured, sendMail, verificationEmail, welcomeEmail } from './mailer';
import { resolvePerson, startSession } from './session';
import {
  MAX_CODE_ATTEMPTS,
  RESEND_COOLDOWN_MS,
  activateUser,
  consumeChallenge,
  createChallenge,
  createUser,
  getChallenge,
  getUser,
  getUserByEmail,
  recordChallengeAttempt,
  recordFailedLogin,
  recordSuccessfulLogin,
  refreshChallenge,
  revokeSessionsForUser,
  setPasswordHash,
  updatePassword,
  type ChallengePurpose,
} from './store';

/**
 * Authentication service.
 *
 * Every entry point returns a discriminated result rather than throwing, so the
 * route handlers stay thin and the UI always gets a message it can render.
 */

export type AuthResult<T = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string; code?: 'locked' | 'invalid' | 'expired' | 'cooldown' | 'exists' };

export interface ChallengeIssued {
  challengeId: string;
  email: string;
  purpose: ChallengePurpose;
  /** True when the code actually left the building over SMTP. */
  emailed: boolean;
  /** Dev-only echo so the flow is usable before SMTP is configured. */
  devCode?: string;
  notice?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const PASSWORD_MIN = 10;

export function passwordProblem(password: string): string | null {
  if (password.length < PASSWORD_MIN) {
    return `Use at least ${PASSWORD_MIN} characters.`;
  }
  // Same ceiling as validatePassword: nothing real is longer, and scrypt
  // shouldn't be handed megabytes.
  if (password.length > 1024) {
    return 'Use at most 1,024 characters.';
  }
  if (!/[a-z]/i.test(password) || !/\d/.test(password)) {
    return 'Include at least one letter and one number.';
  }
  return null;
}

/** Codes are only echoed back when there is no mail transport *and* we are not in production. */
const canEchoCode = () => !mailerConfigured() && process.env.NODE_ENV !== 'production';

async function issueChallenge(input: {
  userId: string;
  email: string;
  name: string;
  purpose: ChallengePurpose;
  existingChallengeId?: string;
}): Promise<ChallengeIssued> {
  const code = generateCode();
  const challenge = input.existingChallengeId
    ? await refreshChallenge(input.existingChallengeId, hashCode(code))
    : await createChallenge({
        userId: input.userId,
        email: input.email,
        purpose: input.purpose,
        codeHash: hashCode(code),
      });

  const delivery = await sendMail(
    verificationEmail({ to: input.email, name: input.name, code, purpose: input.purpose }),
  );

  return {
    challengeId: challenge!.id,
    email: input.email,
    purpose: input.purpose,
    emailed: delivery.delivered,
    ...(canEchoCode() ? { devCode: code } : {}),
    notice: delivery.delivered
      ? undefined
      : delivery.transport === 'log'
        ? canEchoCode()
          ? 'Email delivery is not configured on this server, so the code is shown here for development.'
          : // Production with no mail transport: the code was generated but has
            // nowhere to go, and it is deliberately not echoed. Saying "shown
            // here for development" would point the user at a code that is not
            // on screen, so say what is actually wrong instead.
            'This server cannot send email yet, so the code could not be delivered. Contact your administrator.'
        : `We could not reach the mail server: ${delivery.error ?? 'unknown error'}`,
  };
}

/* -------------------------------------------------------------------------- */
/* Applications                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Approval: the one step that turns an application into an account.
 *
 * Creates the `Person` and issues a claim invite, then emails the link. A
 * rejected application therefore leaves no trace in domain data at all.
 *
 * It cannot simply activate a login, because an applicant who came through
 * the call for applications never chose a password — they applied on a Google
 * Form. The claim link is how they set one, and it is the same flow an
 * admin-issued invite already uses, so there is one way into an account
 * rather than two.
 *
 * The granted role is the admin's to choose; `requestedRole` is a request.
 */
export async function approveApplication(
  applicationId: string,
  reviewer: { id: string },
  overrides?: { role?: Role; institutionId?: string; note?: string; origin?: string },
): Promise<AuthResult<{ personId: string; claimUrl: string; emailed: boolean }>> {
  const application = await getApplication(applicationId);
  if (!application) return { ok: false, error: 'That application no longer exists.', code: 'invalid' };
  if (application.status !== 'pending') {
    return { ok: false, error: `This application was already ${application.status}.`, code: 'invalid' };
  }

  const role = overrides?.role ?? application.requestedRole;
  if (role === 'admin') {
    return { ok: false, error: 'An admin account cannot be granted from an application.' };
  }
  if (!isInviteRole(role)) {
    return { ok: false, error: 'That role cannot be granted from an application.' };
  }

  // Re-checked at approval, not just at import: an invite may have been
  // redeemed for the same address while this sat in the queue.
  if (await getUserByEmail(application.email)) {
    return { ok: false, error: 'An account already exists for that email.', code: 'exists' };
  }

  const person = await createPerson({
    name: application.name,
    role,
    programmeId: application.programmeId,
    email: application.email,
    specialty: (application.specialty || undefined) as Specialty | undefined,
    stage: application.stage || undefined,
    institutionId: overrides?.institutionId,
    location: application.location || undefined,
  });

  const { invite } = await createInvite({
    personId: person.id,
    programmeId: application.programmeId,
    email: application.email,
    role,
    createdBy: reviewer.id,
  });

  const claimUrl = `${overrides?.origin ?? ''}/claim-account?code=${invite.code}`;

  // Best effort. Approval must not fail because the mail server is missing or
  // refused the message — the claim link is returned either way so the admin
  // can pass it on by hand, which is the only route until a domain is
  // verified.
  const delivery = await sendMail(
    inviteEmail({ to: application.email, name: application.name, role, claimUrl }),
  ).catch(() => ({ delivered: false }));

  await markApplicationReviewed(applicationId, {
    status: 'approved',
    reviewedBy: reviewer.id,
    reviewNote: overrides?.note ?? null,
  });

  return { ok: true, personId: person.id, claimUrl, emailed: Boolean(delivery.delivered) };
}

/** Rejection closes the application and touches no domain data at all. */
export async function rejectApplication(
  applicationId: string,
  reviewer: { id: string },
  note?: string,
): Promise<AuthResult> {
  const application = await getApplication(applicationId);
  if (!application) return { ok: false, error: 'That application no longer exists.', code: 'invalid' };
  if (application.status !== 'pending') {
    return { ok: false, error: `This application was already ${application.status}.`, code: 'invalid' };
  }

  await markApplicationReviewed(applicationId, {
    status: 'rejected',
    reviewedBy: reviewer.id,
    reviewNote: note ?? null,
  });

  return { ok: true };
}

/* -------------------------------------------------------------------------- */
/* Invite redemption                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Turns an admin-issued invite into a working login.
 *
 * This is the *only* way a mentor, mentee or coordinator account comes into
 * existence in production (see `SELF_SERVICE_ROLES`): the `Person` already
 * exists from the bulk import that created this invite, so redeeming just
 * attaches a `User` to it and — same as `register()` — hands back a signup
 * challenge rather than a session, so the emailed code that already proves
 * the recipient controls this address also satisfies the platform's "no
 * login without 2FA" rule on this first sign-in.
 */
export async function redeemInvite(code: string, password: string): Promise<AuthResult<ChallengeIssued>> {
  const invite = await getInviteByCode(code);
  if (!invite) return { ok: false, error: 'That invite link is not valid.', code: 'invalid' };

  const status = inviteStatus(invite);
  if (status === 'accepted') {
    return { ok: false, error: 'This invite has already been used — sign in instead.', code: 'invalid' };
  }
  if (status === 'revoked') {
    return { ok: false, error: 'This invite has been revoked. Contact your programme admin.', code: 'invalid' };
  }
  if (status === 'expired') {
    return { ok: false, error: 'This invite has expired. Ask your programme admin to resend it.', code: 'expired' };
  }

  if (await getUserByEmail(invite.email)) {
    return { ok: false, error: 'An account already exists for that email — sign in instead.', code: 'exists' };
  }

  const problem = passwordProblem(password);
  if (problem) return { ok: false, error: problem };

  const person = await resolvePerson(invite.personId);
  if (!person) {
    return { ok: false, error: 'Your profile could not be found. Contact your programme admin.' };
  }
  if (person.blockedAt) {
    return { ok: false, error: 'This invite has been revoked. Contact your programme admin.', code: 'invalid' };
  }

  const user = await createUser({
    email: invite.email,
    name: person.name,
    role: invite.role,
    personId: invite.personId,
    password,
  });

  await markInviteAccepted(invite.id, user.id);

  const issued = await issueChallenge({
    userId: user.id,
    email: user.email,
    name: user.name,
    purpose: 'signup',
  });

  return { ok: true, ...issued };
}

/* -------------------------------------------------------------------------- */
/* Sign-in                                                                     */
/* -------------------------------------------------------------------------- */

export type LoginOutcome =
  | ({ ok: true; status: 'challenge' } & ChallengeIssued)
  | { ok: true; status: 'signed-in'; role: Role }
  | { ok: false; error: string; code?: 'locked' | 'invalid' | 'pending' | 'rejected' };

export async function login(email: string, password: string): Promise<LoginOutcome> {
  const user = await getUserByEmail(email);

  // Same message either way — never reveal whether an address is registered.
  const invalid = { ok: false as const, error: 'Email or password is incorrect.', code: 'invalid' as const };

  if (!user) {
    // Take as long as a real check would, so timing can't reveal it either.
    await decoyPasswordCheck(password);
    return invalid;
  }

  if (user.status === 'locked') {
    return {
      ok: false,
      error: 'Too many failed attempts. Reset your password to unlock this account.',
      code: 'locked',
    };
  }

  // One password check, for everyone. There is no demo bypass any more: the
  // shared credential it accepted was hardcoded in a client component and so
  // shipped to every browser, and it was gated only on Supabase being
  // unconfigured — one environment variable away from authenticating a real
  // account.
  if (!(await verifyPassword(password, user.passwordHash))) {
    await recordFailedLogin(user.id);
    return invalid;
  }

  // Checked after the password, so a block can't be used to learn the address exists.
  const person = await resolvePerson(user.personId);
  if (person?.blockedAt) {
    return { ok: false, error: 'This account has been blocked. Contact your programme admin.', code: 'rejected' };
  }

  // The one moment the plaintext is in hand: upgrade a hash made with older,
  // weaker parameters. Best effort — the sign-in doesn't depend on it.
  if (needsRehash(user.passwordHash)) {
    try {
      await setPasswordHash(user.id, await hashPassword(password));
    } catch (error) {
      console.error('[auth] password rehash failed:', error);
    }
  }

  // Unverified signups always go back through the emailed code.
  if (user.status === 'pending-verification' || !user.emailVerified) {
    const issued = await issueChallenge({
      userId: user.id,
      email: user.email,
      name: user.name,
      purpose: 'signup',
    });
    return { ok: true, status: 'challenge', ...issued };
  }

  if (user.twoFactorEnabled) {
    const issued = await issueChallenge({
      userId: user.id,
      email: user.email,
      name: user.name,
      purpose: 'login',
    });
    return { ok: true, status: 'challenge', ...issued };
  }

  await recordSuccessfulLogin(user.id);
  await startSession(user.id);
  return { ok: true, status: 'signed-in', role: user.role };
}

/* -------------------------------------------------------------------------- */
/* Code verification                                                           */
/* -------------------------------------------------------------------------- */

export async function verifyChallenge(
  challengeId: string,
  code: string,
): Promise<AuthResult<{ role: Role; purpose: ChallengePurpose; resetToken?: string }>> {
  const challenge = await getChallenge(challengeId);
  if (!challenge || challenge.consumed) {
    return { ok: false, error: 'That code is no longer valid. Request a new one.', code: 'expired' };
  }
  if (challenge.expiresAt < Date.now()) {
    return { ok: false, error: 'That code has expired. Request a new one.', code: 'expired' };
  }
  if (challenge.attempts >= MAX_CODE_ATTEMPTS) {
    return { ok: false, error: 'Too many incorrect codes. Request a new one.', code: 'expired' };
  }

  if (!codeMatches(code.trim(), challenge.codeHash)) {
    await recordChallengeAttempt(challengeId);
    const left = MAX_CODE_ATTEMPTS - ((await getChallenge(challengeId))?.attempts ?? 0);
    return {
      ok: false,
      error: left > 0 ? `Incorrect code. ${left} attempt${left === 1 ? '' : 's'} left.` : 'Too many incorrect codes.',
      code: 'invalid',
    };
  }

  const user = await getUser(challenge.userId);
  if (!user) return { ok: false, error: 'That account no longer exists.' };

  // A password reset is finished by the reset endpoint, not by signing in.
  if (challenge.purpose === 'reset') {
    return { ok: true, role: user.role, purpose: 'reset', resetToken: challenge.id };
  }

  await consumeChallenge(challengeId);

  if (challenge.purpose === 'signup') {
    await activateUser(user.id);
    await sendMail(welcomeEmail({ to: user.email, name: user.name, role: user.role }));
  }

  await recordSuccessfulLogin(user.id);
  await startSession(user.id);
  return { ok: true, role: user.role, purpose: challenge.purpose };
}

export async function resendChallenge(challengeId: string): Promise<AuthResult<ChallengeIssued>> {
  const challenge = await getChallenge(challengeId);
  if (!challenge || challenge.consumed) {
    return { ok: false, error: 'Start again — that request has expired.', code: 'expired' };
  }

  const waited = Date.now() - challenge.sentAt;
  if (waited < RESEND_COOLDOWN_MS) {
    const seconds = Math.ceil((RESEND_COOLDOWN_MS - waited) / 1000);
    return { ok: false, error: `Wait ${seconds}s before requesting another code.`, code: 'cooldown' };
  }

  const user = await getUser(challenge.userId);
  if (!user) return { ok: false, error: 'That account no longer exists.' };

  const issued = await issueChallenge({
    userId: user.id,
    email: user.email,
    name: user.name,
    purpose: challenge.purpose,
    existingChallengeId: challenge.id,
  });
  return { ok: true, ...issued };
}

/* -------------------------------------------------------------------------- */
/* Password reset                                                              */
/* -------------------------------------------------------------------------- */

export async function requestPasswordReset(
  email: string,
): Promise<AuthResult<Partial<ChallengeIssued>>> {
  const user = await getUserByEmail(email);

  // Always report success so the endpoint cannot be used to enumerate accounts.
  if (!user) return { ok: true };

  const issued = await issueChallenge({
    userId: user.id,
    email: user.email,
    name: user.name,
    purpose: 'reset',
  });
  return { ok: true, ...issued };
}

export async function resetPassword(
  challengeId: string,
  code: string,
  password: string,
): Promise<AuthResult> {
  const problem = passwordProblem(password);
  if (problem) return { ok: false, error: problem };

  const verified = await verifyChallenge(challengeId, code);
  if (!verified.ok) return verified;

  const challenge = await getChallenge(challengeId);
  if (!challenge) return { ok: false, error: 'That reset request has expired.', code: 'expired' };

  await updatePassword(challenge.userId, password);
  await activateUser(challenge.userId);
  await consumeChallenge(challengeId);
  // A password change invalidates every existing session on other devices.
  await revokeSessionsForUser(challenge.userId);

  return { ok: true };
}

/** Profile behind an account, used by the settings screen. */
export async function profileFor(userId: string) {
  const user = await getUser(userId);
  return user ? getPerson(user.personId) : undefined;
}
