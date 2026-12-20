import { badRequest, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { verifyPassword } from '@/lib/auth/crypto';
import { passwordProblem } from '@/lib/auth/service';
import { endSession } from '@/lib/auth/session';
import {
  deleteUser,
  getSessionRecord,
  getSessionsForUser,
  revokeSession,
  revokeSessionsForUser,
  setTwoFactor,
  updatePassword,
  type User,
} from '@/lib/auth/store';
import { anonymizePerson, getPerson } from '@/lib/db';
import { withStore } from '@/lib/api-scope';

const publicUser = (user: User) => ({
  id: user.id,
  email: user.email,
  name: user.name,
  role: user.role,
  twoFactorEnabled: user.twoFactorEnabled,
  emailVerified: user.emailVerified,
  createdAt: user.createdAt,
  lastLoginAt: user.lastLoginAt,
});

/** GET /api/account — profile, security state and active sessions. */
export const GET = withStore(async () => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { account, session } = auth.auth;
  return ok({
    account: publicUser(account),
    profile: getPerson(account.personId) ?? null,
    sessions: (await getSessionsForUser(account.id)).map((s) => ({
      id: s.id,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
      userAgent: s.userAgent,
      current: s.id === session.id,
    })),
  });
});

/**
 * PATCH /api/account
 *   { twoFactorEnabled: true }                no-op; it is mandatory and cannot be turned off
 *   { currentPassword, newPassword }          change the password
 *   { revokeSessionId } | { revokeOthers }    end other sessions
 */
export const PATCH = withStore(async (request: Request) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { account, session } = auth.auth;
  const body = await readJson<{
    twoFactorEnabled?: boolean;
    currentPassword?: string;
    newPassword?: string;
    revokeSessionId?: string;
    revokeOthers?: boolean;
  }>(request);

  if (!body) return badRequest('Nothing to update.');

  if (body.twoFactorEnabled === false) {
    return badRequest('Two-factor sign-in is required for every account and cannot be turned off.');
  }
  if (body.twoFactorEnabled === true) await setTwoFactor(account.id, true);

  if (body.newPassword) {
    if (!body.currentPassword || !(await verifyPassword(body.currentPassword, account.passwordHash))) {
      return badRequest('Your current password is incorrect.');
    }
    const problem = passwordProblem(body.newPassword);
    if (problem) return badRequest(problem);
    await updatePassword(account.id, body.newPassword);
  }

  if (body.revokeOthers) {
    const others = (await getSessionsForUser(account.id)).filter((s) => s.id !== session.id);
    await Promise.all(others.map((s) => revokeSession(s.id)));
  } else if (body.revokeSessionId && body.revokeSessionId !== session.id) {
    // A session id is not a capability: without this check, any signed-in
    // user could pass any other user's session id and log them out —
    // `revokeSession` never checked whose session it was ending.
    const target = await getSessionRecord(body.revokeSessionId);
    if (target && target.userId === account.id) {
      await revokeSession(body.revokeSessionId);
    }
  }

  return ok({
    account: publicUser(account),
    sessions: (await getSessionsForUser(account.id)).map((s) => ({
      id: s.id,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
      userAgent: s.userAgent,
      current: s.id === session.id,
    })),
  });
});

/**
 * DELETE /api/account — permanent, self-service.
 *
 * Requires the current password as confirmation, same bar as changing one.
 * Removes the login outright and anonymizes the linked profile (see
 * `anonymizePerson` for why that's anonymize, not delete) rather than
 * leaving "email us to be removed" as the only option a real person has.
 */
export const DELETE = withStore(async (request: Request) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { account } = auth.auth;
  const body = await readJson<{ password?: string }>(request);
  if (!body?.password || !(await verifyPassword(body.password, account.passwordHash))) {
    return badRequest('Enter your current password to confirm account deletion.');
  }

  await revokeSessionsForUser(account.id);
  await anonymizePerson(account.personId);
  await deleteUser(account.id);
  await endSession();

  return ok({ deleted: true });
});
