import { badRequest, ok, readJson, type RouteContext } from '@/lib/api';
import { noSuchRecord } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { deleteResource, getResource, resourceView, updateResource } from '@/lib/lms';
import { guardLms, outcome } from '@/lib/lms-api';

/** PATCH /api/lms/resources/:id — `{ title?, note? }`. Admins, who build the tracks. */
export const PATCH = withStore(async (request: Request, ctx: RouteContext<{ id: string }>) => {
  const auth = await guardLms('lms.author', { write: true });
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const resource = getResource(id);
  if (!resource) return noSuchRecord('resource');
  const body = await readJson<{ title?: unknown; note?: unknown }>(request);
  if (!body) return badRequest('Send the changes as JSON.');
  return outcome(await updateResource(resource, body), (r) => ok(resourceView(r)));
});

/** DELETE /api/lms/resources/:id — admins, who build the tracks. */
export const DELETE = withStore(async (_request: Request, ctx: RouteContext<{ id: string }>) => {
  const auth = await guardLms('lms.author', { write: true });
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const resource = getResource(id);
  if (!resource) return noSuchRecord('resource');
  await deleteResource(resource);
  return ok({ deleted: id });
});
