import { ok, type RouteContext } from '@/lib/api';
import { noSuchRecord } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { deleteResource, getResource } from '@/lib/lms';
import { guardLms } from '@/lib/lms-api';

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
