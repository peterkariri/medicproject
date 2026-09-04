import { badRequest, ok, readJson } from '@/lib/api';
import { hydrate, SETS } from '@/lib/data/hydrate';
import { redeemInvite } from '@/lib/auth/service';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { withStore } from '@/lib/api-scope';

/** POST /api/invites/redeem — turns an admin-issued invite into an account and emails a verification code. */
export const POST = withStore(async (request: Request) => {
  const limited = rateLimit(request, LIMITS.signup, 'invite-redeem');
  if (limited) return limited;

  await hydrate(SETS.session);

  const body = await readJson<{ code?: string; password?: string }>(request);
  if (!body?.code || !body?.password) {
    return badRequest('Missing invite code or password.');
  }
  if (typeof body.code !== 'string' || body.code.length > 128) {
    return badRequest('Invalid request.');
  }

  const { validatePassword } = await import('@/lib/validation');
  if (!validatePassword(body.password)) {
    return badRequest('Password does not meet requirements.');
  }

  const result = await redeemInvite(body.code, body.password);
  if (!result.ok) return badRequest(result.error);

  return ok(result);
});
