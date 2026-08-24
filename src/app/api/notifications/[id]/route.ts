import { notFound, ok, readJson, type RouteContext } from '@/lib/api';
import { guard, noSuchRecord } from '@/lib/api-auth';
import { getNotification, markNotificationRead } from '@/lib/db';
import { withStore } from '@/lib/api-scope';

/**
 * `read` is shared by every role in a notification's audience, not per
 * caller — so without an audience check here, anyone signed in could flip
 * the read state of a notification meant for a role they don't hold,
 * silently hiding (or reviving) an alert on a console that isn't theirs.
 */
export const PATCH = withStore(async (request: Request, ctx: RouteContext<{ id: string }>) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const notification = getNotification(id);
  if (!notification) return notFound('Notification not found');
  if (!notification.audience.includes(auth.auth.role) && auth.auth.role !== 'admin') {
    return noSuchRecord('notification');
  }

  const body = await readJson<{ read?: boolean }>(request);
  const updated = await markNotificationRead(id, body?.read ?? true);
  return updated ? ok(updated) : notFound('Notification not found');
});
