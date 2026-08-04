import { badRequest, ok, readJson } from '@/lib/api';
import { hydrate } from '@/lib/data/hydrate';
import { verifyChallenge } from '@/lib/auth/service';

/** POST /api/auth/verify — exchanges an emailed code for a session. */
export async function POST(request: Request) {
  await hydrate();

  const body = await readJson<{ challengeId?: string; code?: string }>(request);
  if (!body?.challengeId || !body?.code) return badRequest('Enter the code we emailed you.');

  const result = await verifyChallenge(body.challengeId, body.code);
  if (!result.ok) return badRequest(result.error);

  return ok(result);
}
