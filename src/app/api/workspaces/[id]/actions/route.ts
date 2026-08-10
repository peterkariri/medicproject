import { badRequest, created, notFound, ok, readJson, type RouteContext } from '@/lib/api';
import { guardMentorship } from '@/lib/api-auth';
import { addActionItem, toggleActionItem } from '@/lib/db';
import { isParticipant } from '@/lib/auth/access';
import { withStore } from '@/lib/api-scope';

export const POST = withStore(async (request: Request, ctx: RouteContext<{ id: string }>) => {
  const { id } = await ctx.params;

  const scoped = await guardMentorship(id, { permission: 'workspace.participate' });
  if (!scoped.ok) return scoped.response;

  const body = await readJson<{ text?: string; assigneeId?: string; dueAt?: string | null }>(
    request,
  );
  if (!body?.text?.trim()) return badRequest('`text` is required.');
  if (!body?.assigneeId) return badRequest('`assigneeId` is required.');
  // Work can only be assigned to someone actually in the pairing.
  if (!isParticipant(scoped.mentorship, body.assigneeId)) {
    return badRequest('`assigneeId` must be the mentor or the mentee of this pairing.');
  }

  const item = await addActionItem(id, {
    text: body.text.trim(),
    assigneeId: body.assigneeId,
    dueAt: body.dueAt ?? null,
  });
  return item ? created(item) : notFound('Workspace not found');
});

/** PATCH — completes or reopens an action item. */
export const PATCH = withStore(async (request: Request, ctx: RouteContext<{ id: string }>) => {
  const { id } = await ctx.params;

  const scoped = await guardMentorship(id, { permission: 'workspace.participate' });
  if (!scoped.ok) return scoped.response;

  const body = await readJson<{ itemId?: string; done?: boolean }>(request);
  if (!body?.itemId) return badRequest('`itemId` is required.');

  const item = await toggleActionItem(id, body.itemId, body.done);
  return item ? ok(item) : notFound('Action item not found');
});
