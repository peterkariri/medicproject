import { badRequest, notFound, ok, readJson, type RouteContext } from '@/lib/api';
import { guard, noSuchRecord } from '@/lib/api-auth';
import { resolveMentorship } from '@/lib/auth/access';
import { decideGoal, getGoal } from '@/lib/db';
import type { GoalStatus } from '@/lib/types';
import { withStore } from '@/lib/api-scope';

const VALID: GoalStatus[] = ['pending', 'approved', 'rejected'];

/**
 * PATCH /api/goals/:id — `{ status: 'approved' | 'rejected' }`
 *
 * `goals.decide` only confirms the caller's *role* may decide goals — a
 * mentor, not which mentor. The goal's own pairing has to be resolved and
 * checked too, otherwise any mentor could approve or reject any other
 * mentor's mentee's goal just by guessing its id.
 */
export const PATCH = withStore(async (request: Request, ctx: RouteContext<{ id: string }>) => {
  const auth = await guard('goals.decide');
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const body = await readJson<{ status?: GoalStatus }>(request);

  if (!body?.status || !VALID.includes(body.status)) {
    return badRequest('`status` must be one of: pending, approved, rejected.');
  }

  const goal = getGoal(id);
  if (!goal) return notFound('Goal not found');

  // Deny and missing answer alike, same as `guardMentorship`, so this cannot
  // be used to enumerate real goal ids by watching for a 403 vs 404 split.
  const resolved = resolveMentorship(auth.auth, goal.mentorshipId, 'private');
  if (!resolved.ok) return noSuchRecord('goal');

  const updated = await decideGoal(id, body.status);
  return updated ? ok(updated) : notFound('Goal not found');
});
