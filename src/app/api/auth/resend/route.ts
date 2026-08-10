import { NextResponse } from 'next/server';
import { hydrate } from '@/lib/data/hydrate';
import { badRequest, ok, readJson } from '@/lib/api';
import { resendChallenge } from '@/lib/auth/service';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { withStore } from '@/lib/api-scope';

/** POST /api/auth/resend — re-sends a verification code, subject to a cooldown. */
export const POST = withStore(async (request: Request) => {
  // The per-challenge cooldown is 45s; this caps the total volume of mail one
  // caller can trigger regardless of how many challenges they hold.
  const limited = rateLimit(request, LIMITS.email, 'resend');
  if (limited) return limited;

  await hydrate();

  const body = await readJson<{ challengeId?: string }>(request);
  if (!body?.challengeId) return badRequest('Nothing to resend.');

  const result = await resendChallenge(body.challengeId);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.code === 'cooldown' ? 429 : 400 },
    );
  }

  return ok(result);
});
