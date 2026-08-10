import { notFound, ok, readJson, type RouteContext } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { markNotificationRead } from '@/lib/db';
import { withStore } from '@/lib/api-scope';

export const PATCH = withStore(async (request: Request, ctx: RouteContext<{ id: string }>) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const body = await readJson<{ read?: boolean }>(request);
  const updated = await markNotificationRead(id, body?.read ?? true);
  return updated ? ok(updated) : notFound('Notification not found');
});
