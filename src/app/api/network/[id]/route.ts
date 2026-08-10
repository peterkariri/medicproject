import { badRequest, notFound, ok, readJson, type RouteContext } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { updateConnection } from '@/lib/db';
import type { NetworkConnection } from '@/lib/types';
import { withStore } from '@/lib/api-scope';

const VALID: NetworkConnection['status'][] = ['connected', 'suggested', 'pending'];

export const PATCH = withStore(async (request: Request, ctx: RouteContext<{ id: string }>) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const body = await readJson<{ status?: NetworkConnection['status'] }>(request);

  if (!body?.status || !VALID.includes(body.status)) {
    return badRequest('`status` must be one of: connected, suggested, pending.');
  }

  const conn = await updateConnection(id, body.status);
  return conn ? ok(conn) : notFound('Connection not found');
});
