import { ok, readJson, type RouteContext } from '@/lib/api';
import { guard, noSuchRecord } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { getBroadcast, sendEmailBatch } from '@/lib/broadcasts';
import { SETS } from '@/lib/data/hydrate';
import { publicOrigin } from '@/lib/public-origin';

/**
 * POST /api/broadcasts/:id/email — { skip?: personId[] }
 *
 * Sends the next few email copies of the caller's own broadcast and says how
 * many remain; the page calls again until none do.
 */
export const POST = withStore(async (request: Request, { params }: RouteContext<{ id: string }>) => {
  const auth = await guard('broadcast.send', SETS.broadcasts);
  if (!auth.ok) return auth.response;
  const b = getBroadcast((await params).id);
  if (!b || b.authorId !== auth.auth.user.id || !b.emailWanted) return noSuchRecord('broadcast');
  const body = (await readJson<{ skip?: unknown }>(request)) ?? {};
  const skip = Array.isArray(body.skip) ? body.skip.filter((x): x is string => typeof x === 'string') : [];
  return ok(await sendEmailBatch(b, publicOrigin(request), skip));
});
