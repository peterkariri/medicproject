import { badRequest, ok, readJson } from '@/lib/api';
import { hydrate } from '@/lib/data/hydrate';
import { requestPasswordReset, resetPassword } from '@/lib/auth/service';

/** POST /api/auth/password — starts a reset by emailing a code. */
export async function POST(request: Request) {
  await hydrate();

  const body = await readJson<{ email?: string }>(request);
  if (!body?.email) return badRequest('Enter your email address.');

  const result = await requestPasswordReset(body.email);
  if (!result.ok) return badRequest(result.error);

  // The response is deliberately identical whether or not the account exists.
  return ok(result);
}

/** PUT /api/auth/password — completes the reset with the code and a new password. */
export async function PUT(request: Request) {
  await hydrate();

  const body = await readJson<{ challengeId?: string; code?: string; password?: string }>(request);
  if (!body?.challengeId || !body?.code || !body?.password) {
    return badRequest('Code and new password are required.');
  }

  const result = await resetPassword(body.challengeId, body.code, body.password);
  if (!result.ok) return badRequest(result.error);

  return ok({ reset: true });
}
