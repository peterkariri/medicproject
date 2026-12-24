import { badRequest, ok, readJson, type RouteContext } from '@/lib/api';
import { withStore } from '@/lib/api-scope';
import { adminView, deleteModule, moveModule, updateModule } from '@/lib/lms';
import { guardTrackModule, outcome } from '@/lib/lms-api';

/**
 * PATCH /api/lms/modules/:id — `{ title?, description? }` or `{ move: 'up' | 'down' }` (within its track).
 * DELETE /api/lms/modules/:id — removes it with its resources, files and progress.
 *
 * Admins only: they build the tracks.
 */
export const PATCH = withStore(async (request: Request, ctx: RouteContext<{ id: string }>) => {
  const { id } = await ctx.params;
  const guarded = await guardTrackModule(id, { write: true });
  if (!guarded.ok) return guarded.response;
  const body = await readJson<Record<string, unknown>>(request);
  if (!body) return badRequest('Send the changes as JSON.');

  if (body.move !== undefined) {
    if (body.move !== 'up' && body.move !== 'down') return badRequest('`move` must be up or down.');
    return outcome(await moveModule(guarded.mod, body.move), () =>
      ok(adminView()),
    );
  }
  return outcome(await updateModule(guarded.mod, body), ok);
});

export const DELETE = withStore(async (_request: Request, ctx: RouteContext<{ id: string }>) => {
  const { id } = await ctx.params;
  const guarded = await guardTrackModule(id, { write: true });
  if (!guarded.ok) return guarded.response;
  await deleteModule(guarded.mod);
  return ok({ deleted: id });
});
