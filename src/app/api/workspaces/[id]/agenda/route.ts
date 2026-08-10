import { badRequest, created, notFound, ok, readJson, type RouteContext } from '@/lib/api';
import { guardMentorship } from '@/lib/api-auth';
import { addAgendaItem, toggleAgendaItem } from '@/lib/db';
import { withStore } from '@/lib/api-scope';

export const POST = withStore(async (request: Request, ctx: RouteContext<{ id: string }>) => {
  const { id } = await ctx.params;

  const scoped = await guardMentorship(id, { permission: 'workspace.participate' });
  if (!scoped.ok) return scoped.response;

  const body = await readJson<{ text?: string }>(request);
  if (!body?.text?.trim()) return badRequest('`text` is required.');

  const item = await addAgendaItem(id, body.text.trim());
  return item ? created(item) : notFound('Workspace not found');
});

/** PATCH — toggles a single agenda item. */
export const PATCH = withStore(async (request: Request, ctx: RouteContext<{ id: string }>) => {
  const { id } = await ctx.params;

  const scoped = await guardMentorship(id, { permission: 'workspace.participate' });
  if (!scoped.ok) return scoped.response;

  const body = await readJson<{ itemId?: string; done?: boolean }>(request);
  if (!body?.itemId) return badRequest('`itemId` is required.');

  const item = await toggleAgendaItem(id, body.itemId, body.done);
  return item ? ok(item) : notFound('Agenda item not found');
});
