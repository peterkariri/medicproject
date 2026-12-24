import { ok, type RouteContext } from '@/lib/api';
import { guard, noSuchRecord } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { getBroadcast, markRead } from '@/lib/broadcasts';
import { SETS } from '@/lib/data/hydrate';

/** POST /api/broadcasts/:id/read — marks one sent to the caller as read. */
export const POST = withStore(async (_request: Request, { params }: RouteContext<{ id: string }>) => {
  const auth = await guard(undefined, SETS.broadcasts);
  if (!auth.ok) return auth.response;
  const b = getBroadcast((await params).id);
  // Not sent to them reads the same as not there.
  if (!b || !(await markRead(b, auth.auth.user.id))) return noSuchRecord('broadcast');
  return ok({ id: b.id, read: true });
});
