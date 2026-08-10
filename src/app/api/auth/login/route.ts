import { NextResponse } from 'next/server';
import { hydrate } from '@/lib/data/hydrate';
import { badRequest, ok, readJson } from '@/lib/api';
import { login } from '@/lib/auth/service';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { withStore } from '@/lib/api-scope';

/** POST /api/auth/login — password check, then either a code or a session. */
export const POST = withStore(async (request: Request) => {
  // Per-account lockout does not stop one client spraying a single guess
  // across many accounts, so cap attempts per caller as well.
  const limited = rateLimit(request, LIMITS.login, 'login');
  if (limited) return limited;

  await hydrate();

  const body = await readJson<{ email?: string; password?: string }>(request);
  if (!body?.email || !body?.password) return badRequest('Email and password are required.');

  const result = await login(body.email, body.password);

  if (!result.ok) {
    // 423 marks a locked account so the client can offer a reset link.
    return NextResponse.json(
      { error: result.error },
      { status: result.code === 'locked' ? 423 : 401 },
    );
  }

  return ok(result);
});
