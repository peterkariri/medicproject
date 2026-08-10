import { ok, type RouteContext } from '@/lib/api';
import { guardMentorship } from '@/lib/api-auth';
import { isParticipant } from '@/lib/auth/access';
import { getPerson, getWorkspace } from '@/lib/db';
import { computeHealth, riskSummary } from '@/lib/health';
import { withStore } from '@/lib/api-scope';

export const GET = withStore(async (_request: Request, ctx: RouteContext<{ id: string }>) => {
  const { id } = await ctx.params;

  // Pairing metadata is visible to participants and to programme oversight.
  const scoped = await guardMentorship(id, { level: 'read' });
  if (!scoped.ok) return scoped.response;

  const { mentorship, auth } = scoped;
  const health = computeHealth(mentorship);

  return ok({
    ...mentorship,
    health,
    risk: riskSummary(mentorship, health),
    mentor: getPerson(mentorship.mentorId) ?? null,
    mentee: getPerson(mentorship.menteeId) ?? null,
    // The workspace carries private notes, so it rides along only for the
    // people actually in the pairing — a coordinator sees the metadata above.
    workspace: isParticipant(mentorship, auth.user.id) ? (getWorkspace(id) ?? null) : null,
  });
});
