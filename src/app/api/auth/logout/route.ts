import { ok } from '@/lib/api';
import { hydrate } from '@/lib/data/hydrate';
import { endSession } from '@/lib/auth/session';
import { withStore } from '@/lib/api-scope';

/** POST /api/auth/logout — revokes the session record and clears the cookie. */
export const POST = withStore(async () => {
  await hydrate();

  await endSession();
  return ok({ signedOut: true });
});
