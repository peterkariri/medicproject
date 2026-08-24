import { badRequest, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { verifyPassword } from '@/lib/auth/crypto';
import { passwordProblem } from '@/lib/auth/service';
import {
  getSessionRecord,
  getSessionsForUser,
  revokeSession,
  setTwoFactor,
  updatePassword,
  type User,
} from '@/lib/auth/store';
import { getPerson } from '@/lib/db';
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
 *   { twoFactorEnabled }                      toggle the emailed second factor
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

  if (typeof body.twoFactorEnabled === 'boolean') {
    await setTwoFactor(account.id, body.twoFactorEnabled);
  }

  if (body.newPassword) {
    if (!body.currentPassword || !verifyPassword(body.currentPassword, account.passwordHash)) {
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
