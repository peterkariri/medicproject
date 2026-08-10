import { badRequest, notFound, ok, readJson, type RouteContext } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { advanceMilestone } from '@/lib/db';
import { withStore } from '@/lib/api-scope';

/** PATCH /api/milestones/:id — `{ progress: 0–100 }`. Completing one promotes the next. */
export const PATCH = withStore(async (request: Request, ctx: RouteContext<{ id: string }>) => {
  const auth = await guard('roadmap.edit');
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const body = await readJson<{ progress?: number }>(request);

  if (typeof body?.progress !== 'number' || Number.isNaN(body.progress)) {
    return badRequest('`progress` must be a number between 0 and 100.');
  }

  const milestone = await advanceMilestone(id, body.progress);
  return milestone ? ok(milestone) : notFound('Milestone not found');
});
