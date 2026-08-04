import { badRequest, created, notFound, ok, readJson, type RouteContext } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { addActionItem, toggleActionItem } from '@/lib/db';

export async function POST(request: Request, ctx: RouteContext<{ id: string }>) {
  const auth = await guard('workspace.participate');
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const body = await readJson<{ text?: string; assigneeId?: string; dueAt?: string | null }>(
    request,
  );
  if (!body?.text?.trim()) return badRequest('`text` is required.');
  if (!body?.assigneeId) return badRequest('`assigneeId` is required.');

  const item = await addActionItem(id, {
    text: body.text.trim(),
    assigneeId: body.assigneeId,
    dueAt: body.dueAt ?? null,
  });
  return item ? created(item) : notFound('Workspace not found');
}

/** PATCH — completes or reopens an action item. */
export async function PATCH(request: Request, ctx: RouteContext<{ id: string }>) {
  const auth = await guard('workspace.participate');
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const body = await readJson<{ itemId?: string; done?: boolean }>(request);
  if (!body?.itemId) return badRequest('`itemId` is required.');

  const item = await toggleActionItem(id, body.itemId, body.done);
  return item ? ok(item) : notFound('Action item not found');
}
