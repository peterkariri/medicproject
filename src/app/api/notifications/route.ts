import { ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { getNotifications, markAllNotificationsRead } from '@/lib/db';

export async function GET() {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const items = getNotifications(auth.auth.role);
  return ok({ items, unread: items.filter((n) => !n.read).length });
}

/** `{ action: 'read-all' }` marks everything visible to the role as read. */
export async function POST(request: Request) {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const body = await readJson<{ action?: string }>(request);
  if (body?.action === 'read-all') await markAllNotificationsRead(auth.auth.role);

  const items = getNotifications(auth.auth.role);
  return ok({ items, unread: items.filter((n) => !n.read).length });
}
