import { notFound, ok, type RouteContext } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { getMentorship, getPerson, getWorkspace } from '@/lib/db';
import { computeHealth, riskSummary } from '@/lib/health';

export async function GET(_request: Request, ctx: RouteContext<{ id: string }>) {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const mentorship = getMentorship(id);
  if (!mentorship) return notFound('Mentorship not found');

  const health = computeHealth(mentorship);
  return ok({
    ...mentorship,
    health,
    risk: riskSummary(mentorship, health),
    mentor: getPerson(mentorship.mentorId) ?? null,
    mentee: getPerson(mentorship.menteeId) ?? null,
    workspace: getWorkspace(id) ?? null,
  });
}
