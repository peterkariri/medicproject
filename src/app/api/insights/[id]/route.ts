import { notFound, ok, type RouteContext } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { dismissInsight } from '@/lib/db';

export async function DELETE(_request: Request, ctx: RouteContext<{ id: string }>) {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const dismissed = await dismissInsight(id);
  return dismissed ? ok(dismissed) : notFound('Insight not found');
}
