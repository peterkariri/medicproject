import { createPerson, getPerson } from '../db';
import { DEMO_PROGRAMME_ID } from '../seed';
import { isSelfServiceRole } from '../roles';
import {
  createApplication,
  getApplication,
  getPendingApplicationByEmail,
  isApplicationRole,
  markApplicationReviewed,
} from '../applications';
import { getInviteByCode, inviteStatus, markInviteAccepted } from '../invites';
import { isSupabaseConfigured } from '../supabase';
import type { Role, Specialty } from '../types';
import { codeMatches, generateCode, hashCode, hashPassword, verifyPassword } from './crypto';
import { mailerConfigured, sendMail, verificationEmail, welcomeEmail } from './mailer';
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

export interface ApplyInput {
  name: string;
  email: string;
  password: string;
  role: Role;
  institutionName: string;
  specialty?: string;
  stage?: string;
  location?: string;
  motivation?: string;
}

/**
 * Public signup: records an application. It never creates a `User`, so it can
 * never, on its own, produce a login.
 *
 * This replaced an older `register()` that built the `Person` and `User`
 * immediately and relied on an emailed code to activate them. Two reasons it
 * had to go. Spam and mistyped applications would have landed permanently in
 * `people` — the roster, the statistics and the matching pool — because a
 * `Person` has no "provisional" state to sit in. And the emailed code made the
 * whole path unusable until SMTP and a verified domain existed. An admin
 * reading each application is both a stronger gate and one that works today.
 */
export async function applyForAccount(
  input: ApplyInput,
): Promise<AuthResult<{ applicationId: string }>> {
  const email = input.email.trim().toLowerCase();

  if (!input.name.trim()) return { ok: false, error: 'Tell us your name.' };
  if (!EMAIL_RE.test(email)) return { ok: false, error: 'Enter a valid email address.' };
  if (!input.institutionName.trim()) {
    return { ok: false, error: 'Tell us where you study or work.' };
  }

  // Defence in depth: the route checks this too, but this function has to hold
  // the line on its own. `SELF_SERVICE_ROLES` is what stops someone posting
  // `admin` straight at the API and landing in the queue asking for the
  // platform — a request an approving admin might not read closely.
  if (!isSelfServiceRole(input.role) || !isApplicationRole(input.role)) {
    return { ok: false, error: 'Choose a valid role.' };
  }

  const problem = passwordProblem(input.password);
  if (problem) return { ok: false, error: problem };

  if (await getUserByEmail(email)) {
    return { ok: false, error: 'An account already exists for that email — sign in instead.', code: 'exists' };
  }
  if (await getPendingApplicationByEmail(email)) {
    return {
      ok: false,
      error: 'An application for that email is already with the team.',
      code: 'exists',
    };
  }

  const application = await createApplication({
    programmeId: DEMO_PROGRAMME_ID,
    name: input.name,
    email,
    requestedRole: input.role,
    institutionName: input.institutionName,
    specialty: input.specialty ?? '',
    stage: input.stage ?? '',
    location: input.location ?? '',
    motivation: input.motivation,
    // Hashed now, carried on the application, and handed to `createUser` on
    // approval. The applicant signs in with what they already chose, so
    // approval needs no second step and no email.
    passwordHash: hashPassword(input.password),
  });

  return { ok: true, applicationId: application.id };
}

/**
 * Approval: the one step that turns an application into an account.
 *
 * Creates the `Person` and the `User` together, so a rejected application
 * leaves no trace in domain data. The granted role is the admin's to choose —
 * `requestedRole` is a request, and this signature makes overriding it the
 * normal case rather than something a caller has to remember.
 */
export async function approveApplication(
  applicationId: string,
  reviewer: { id: string },
  overrides?: { role?: Role; institutionId?: string; note?: string },
): Promise<AuthResult<{ userId: string }>> {
  const application = await getApplication(applicationId);
  if (!application) return { ok: false, error: 'That application no longer exists.', code: 'invalid' };
  if (application.status !== 'pending') {
    return { ok: false, error: `This application was already ${application.status}.`, code: 'invalid' };
  }

  const role = overrides?.role ?? application.requestedRole;
  if (role === 'admin') {
    return { ok: false, error: 'An admin account cannot be granted from an application.' };
  }

  // Re-checked at approval, not just at signup: an invite may have been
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

  const user = await createUser({
    email: application.email,
    name: application.name,
    role,
    personId: person.id,
    passwordHash: application.passwordHash,
    // A human has read this application. That is the trust gate the emailed
    // code provides elsewhere, so the account is usable immediately.
    preVerified: true,
  });

  await markApplicationReviewed(applicationId, {
    status: 'approved',
    reviewedBy: reviewer.id,
    reviewNote: overrides?.note ?? null,
    createdUserId: user.id,
  });

  // Best effort: approval must not fail because the mail server is missing.
  await sendMail(welcomeEmail({ to: user.email, name: user.name, role })).catch(() => undefined);

  return { ok: true, userId: user.id };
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
    // There may be no account yet because the application is still in the
    // queue. Telling the applicant that is far better than "incorrect
    // password" for someone whose credentials are in fact correct — but it is
    // only said to a caller who proves they know the password on that
    // application. Checking the hash first is what stops the sign-in form
    // becoming an oracle for which addresses have applied.
    const application = await getPendingApplicationByEmail(email);
    if (application && verifyPassword(password, application.passwordHash)) {
      return {
        ok: false,
        error:
          'Your application has not been reviewed yet. You will be able to sign in as soon as the programme team approves it.',
        code: 'pending',
      };
    }
    return invalid;
  }

  if (user.status === 'locked') {
    return {
      ok: false,
      error: 'Too many failed attempts. Reset your password to unlock this account.',
      code: 'locked',
    };
  }

  // Demo credentials only ever apply to the seeded in-memory store used for
  // local dev, CI and reviewer walkthroughs. Once Supabase is configured this
  // is a real production database — a password hardcoded in the shipped JS
  // bundle (see DemoAccounts.tsx) must never authenticate a real row in it,
  // regardless of what email that row happens to have.
  const demoModeActive = !isSupabaseConfigured();
  const isDemoEmail = demoModeActive && user.email.toLowerCase().endsWith('@ghmp.health');
  const isDemoPass = demoModeActive && password === 'GhmpDemo!2025';
  const passValid = verifyPassword(password, user.passwordHash) || (isDemoEmail && isDemoPass);

  if (!passValid) {
    await recordFailedLogin(user.id);
    return invalid;
  }

  // Demo accounts bypass 2FA / email verification checks for seamless evaluation
  if (isDemoEmail && isDemoPass) {
    await recordSuccessfulLogin(user.id);
    await startSession(user.id);
    return { ok: true, status: 'signed-in', role: user.role };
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
