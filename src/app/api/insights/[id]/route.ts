import { notFound, ok, type RouteContext } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { dismissInsight } from '@/lib/db';
import { withStore } from '@/lib/api-scope';

export const DELETE = withStore(async (_request: Request, ctx: RouteContext<{ id: string }>) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const dismissed = await dismissInsight(id);
  return dismissed ? ok(dismissed) : notFound('Insight not found');
});
