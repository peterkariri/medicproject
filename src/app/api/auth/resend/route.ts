import { NextResponse } from 'next/server';
import { hydrate } from '@/lib/data/hydrate';
import { badRequest, ok, readJson } from '@/lib/api';
import { resendChallenge } from '@/lib/auth/service';

/** POST /api/auth/resend — re-sends a verification code, subject to a cooldown. */
export async function POST(request: Request) {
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
}
