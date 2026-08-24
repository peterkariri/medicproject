import { notFound, ok, readJson, type RouteContext } from '@/lib/api';
import { guardMentorship } from '@/lib/api-auth';
import { recordIntervention } from '@/lib/db';
import { withStore } from '@/lib/api-scope';

/**
 * Records a coordinator intervention. This is a real state change: it resets
 * the pair's inactivity clock, schedules an extra session and clears any
 * communication flag, so the health score responds immediately.
 *
 * `guardMentorship` (not a bare `guard`) because a permission alone checks
 * the caller's *role*, not that this particular pairing is theirs to
 * oversee — without it a coordinator in one programme could intervene on a
 * pairing that belongs to a different programme just by knowing its id.
 */
export const POST = withStore(async (request: Request, ctx: RouteContext<{ id: string }>) => {
  const { id } = await ctx.params;

  const scoped = await guardMentorship(id, { permission: 'programme.intervene', level: 'read' });
  if (!scoped.ok) return scoped.response;

  const body = await readJson<{ note?: string }>(request);
  const result = await recordIntervention(
    scoped.mentorship.id,
    body?.note?.trim() || 'Re-engagement session scheduled',
  );
  return result ? ok(result) : notFound('Mentorship not found');
});
