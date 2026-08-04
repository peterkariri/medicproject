import { badRequest, created, notFound, ok, readJson, type RouteContext } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { addAgendaItem, toggleAgendaItem } from '@/lib/db';

export async function POST(request: Request, ctx: RouteContext<{ id: string }>) {
  const auth = await guard('workspace.participate');
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const body = await readJson<{ text?: string }>(request);
  if (!body?.text?.trim()) return badRequest('`text` is required.');

  const item = await addAgendaItem(id, body.text.trim());
  return item ? created(item) : notFound('Workspace not found');
}

/** PATCH — toggles a single agenda item. */
export async function PATCH(request: Request, ctx: RouteContext<{ id: string }>) {
  const auth = await guard('workspace.participate');
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const body = await readJson<{ itemId?: string; done?: boolean }>(request);
  if (!body?.itemId) return badRequest('`itemId` is required.');

  const item = await toggleAgendaItem(id, body.itemId, body.done);
  return item ? ok(item) : notFound('Agenda item not found');
}
