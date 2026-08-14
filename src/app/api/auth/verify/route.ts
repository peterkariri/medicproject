import { badRequest, ok, readJson } from '@/lib/api';
import { hydrate } from '@/lib/data/hydrate';
import { verifyChallenge } from '@/lib/auth/service';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { withStore } from '@/lib/api-scope';

/** POST /api/auth/verify — exchanges an emailed code for a session. */
export const POST = withStore(async (request: Request) => {
  // A six-digit code is only 10^6 wide; the per-challenge attempt cap plus
  // this per-caller cap keep brute force out of reach.
  const limited = rateLimit(request, LIMITS.login, 'verify');
  if (limited) return limited;

  await hydrate();

  const body = await readJson<{ challengeId?: string; code?: string }>(request);
  if (!body?.challengeId || !body?.code) return badRequest('Enter the code we emailed you.');

  // Validate format: challenge id and code must be reasonable lengths.
  if (typeof body.challengeId !== 'string' || body.challengeId.length > 64) {
    return badRequest('Invalid request.');
  }
  if (typeof body.code !== 'string' || !/^[0-9]{6}$/.test(body.code.trim())) {
    return badRequest('Enter the 6-digit code we emailed you.');
  }

  const result = await verifyChallenge(body.challengeId, body.code);
  if (!result.ok) return badRequest(result.error);

  return ok(result);
});
