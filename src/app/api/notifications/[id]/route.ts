import { notFound, ok, readJson, type RouteContext } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { markNotificationRead } from '@/lib/db';

export async function PATCH(request: Request, ctx: RouteContext<{ id: string }>) {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const body = await readJson<{ read?: boolean }>(request);
  const updated = await markNotificationRead(id, body?.read ?? true);
  return updated ? ok(updated) : notFound('Notification not found');
}
