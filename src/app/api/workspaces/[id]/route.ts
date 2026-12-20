import { badRequest, notFound, ok, readJson, type RouteContext } from '@/lib/api';
import { guardMentorship } from '@/lib/api-auth';
import { SETS } from '@/lib/data/hydrate';
import { ensureWorkspace, getPerson, updateNotes } from '@/lib/db';
import { computeHealth } from '@/lib/health';
import { withStore } from '@/lib/api-scope';

export const GET = withStore(async (_request: Request, ctx: RouteContext<{ id: string }>) => {
  const { id } = await ctx.params;

  // Shared notes and session synthesis are private to the pairing.
  const scoped = await guardMentorship(id, { collections: SETS.workspace });
  if (!scoped.ok) return scoped.response;

  const workspace = await ensureWorkspace(id);
  if (!workspace) return notFound('Workspace not found');

  const { mentorship } = scoped;
  return ok({
    workspace,
    mentorship,
    health: computeHealth(mentorship),
    mentor: getPerson(mentorship.mentorId) ?? null,
    mentee: getPerson(mentorship.menteeId) ?? null,
  });
});

/** PATCH — persists the shared notes document. */
export const PATCH = withStore(async (request: Request, ctx: RouteContext<{ id: string }>) => {
  const { id } = await ctx.params;

  const scoped = await guardMentorship(id, {
    permission: 'workspace.participate',
    collections: SETS.workspace,
  });
  if (!scoped.ok) return scoped.response;

  const body = await readJson<{ notes?: string }>(request);
  if (typeof body?.notes !== 'string') return badRequest('`notes` must be a string.');

  const updated = await updateNotes(id, body.notes);
  return updated ? ok(updated) : notFound('Workspace not found');
});
