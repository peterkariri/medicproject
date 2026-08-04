import { badRequest, notFound, ok, readJson, type RouteContext } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { getMentorship, getPerson, getWorkspace, updateNotes } from '@/lib/db';
import { computeHealth } from '@/lib/health';

export async function GET(_request: Request, ctx: RouteContext<{ id: string }>) {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const workspace = getWorkspace(id);
  const mentorship = getMentorship(id);
  if (!workspace || !mentorship) return notFound('Workspace not found');

  return ok({
    workspace,
    mentorship,
    health: computeHealth(mentorship),
    mentor: getPerson(mentorship.mentorId) ?? null,
    mentee: getPerson(mentorship.menteeId) ?? null,
  });
}

/** PATCH — persists the shared notes document. */
export async function PATCH(request: Request, ctx: RouteContext<{ id: string }>) {
  const auth = await guard('workspace.participate');
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const body = await readJson<{ notes?: string }>(request);
  if (typeof body?.notes !== 'string') return badRequest('`notes` must be a string.');

  const updated = await updateNotes(id, body.notes);
  return updated ? ok(updated) : notFound('Workspace not found');
}
