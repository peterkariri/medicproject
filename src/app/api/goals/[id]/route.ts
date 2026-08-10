import { badRequest, notFound, ok, readJson, type RouteContext } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { decideGoal } from '@/lib/db';
import type { GoalStatus } from '@/lib/types';
import { withStore } from '@/lib/api-scope';

const VALID: GoalStatus[] = ['pending', 'approved', 'rejected'];

/** PATCH /api/goals/:id — `{ status: 'approved' | 'rejected' }` */
export const PATCH = withStore(async (request: Request, ctx: RouteContext<{ id: string }>) => {
  const auth = await guard('goals.decide');
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const body = await readJson<{ status?: GoalStatus }>(request);

  if (!body?.status || !VALID.includes(body.status)) {
    return badRequest('`status` must be one of: pending, approved, rejected.');
  }

  const goal = await decideGoal(id, body.status);
  return goal ? ok(goal) : notFound('Goal not found');
});
