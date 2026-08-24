import { badRequest, notFound, ok, readJson, type RouteContext } from '@/lib/api';
import { guard, noSuchRecord } from '@/lib/api-auth';
import { advanceMilestone, getMilestone } from '@/lib/db';
import { withStore } from '@/lib/api-scope';

/**
 * PATCH /api/milestones/:id — `{ progress: 0–100 }`. Completing one promotes the next.
 *
 * `roadmap.edit` only confirms the caller may edit *a* roadmap — every
 * mentee and mentor has it, for their own. The milestone itself has to be
 * checked too, otherwise any of them could advance or complete anyone else's
 * milestone just by guessing its id.
 */
export const PATCH = withStore(async (request: Request, ctx: RouteContext<{ id: string }>) => {
  const auth = await guard('roadmap.edit');
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const body = await readJson<{ progress?: number }>(request);

  if (typeof body?.progress !== 'number' || Number.isNaN(body.progress)) {
    return badRequest('`progress` must be a number between 0 and 100.');
  }

  const milestone = getMilestone(id);
  if (!milestone) return notFound('Milestone not found');
  if (milestone.userId !== auth.auth.user.id && auth.auth.role !== 'admin') {
    return noSuchRecord('milestone');
  }

  const updated = await advanceMilestone(id, body.progress);
  return updated ? ok(updated) : notFound('Milestone not found');
});
