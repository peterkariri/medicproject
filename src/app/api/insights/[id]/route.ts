import { notFound, ok, type RouteContext } from '@/lib/api';
import { guard, noSuchRecord } from '@/lib/api-auth';
import { dismissInsight, getInsight } from '@/lib/db';
import { withStore } from '@/lib/api-scope';

/**
 * `dismissed` applies to a whole role's audience, not just the caller — so
 * without an audience check, anyone signed in could permanently dismiss an
 * insight meant for a different role, suppressing it for everyone who
 * actually holds that role.
 */
export const DELETE = withStore(async (_request: Request, ctx: RouteContext<{ id: string }>) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const insight = getInsight(id);
  if (!insight) return notFound('Insight not found');
  if (!insight.audience.includes(auth.auth.role) && auth.auth.role !== 'admin') {
    return noSuchRecord('insight');
  }

  const dismissed = await dismissInsight(id);
  return dismissed ? ok(dismissed) : notFound('Insight not found');
});
