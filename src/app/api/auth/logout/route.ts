import { ok } from '@/lib/api';
import { hydrate } from '@/lib/data/hydrate';
import { endSession } from '@/lib/auth/session';

/** POST /api/auth/logout — revokes the session record and clears the cookie. */
export async function POST() {
  await hydrate();

  await endSession();
  return ok({ signedOut: true });
}
