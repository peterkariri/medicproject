import { badRequest, created, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { can } from '@/lib/auth/policy';
import { composerFor, createBroadcast, inboxFor, sentBy, type BroadcastDraft } from '@/lib/broadcasts';
import { SETS } from '@/lib/data/hydrate';

/**
 * GET /api/broadcasts — the caller's announcements: what was sent to them,
 * what they sent, and (if their role may send) who they can send to.
 */
export const GET = withStore(async () => {
  const auth = await guard(undefined, SETS.broadcasts);
  if (!auth.ok) return auth.response;
  const { role, user } = auth.auth;
  const sender = can(role, 'broadcast.send');
  return ok({
    inbox: inboxFor(user.id),
    sent: sender ? sentBy(user.id) : [],
    composer: sender ? composerFor(user) : null,
  });
});

/** POST /api/broadcasts — { audience: Role[], category?, title, body, email? } */
export const POST = withStore(async (request: Request) => {
  const auth = await guard('broadcast.send', SETS.broadcasts);
  if (!auth.ok) return auth.response;
  const draft = await readJson<BroadcastDraft>(request);
  if (!draft) return badRequest('Send the broadcast as JSON.');
  const result = await createBroadcast(auth.auth.user, draft);
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return created({ id: result.value.id, recipients: result.value.recipientIds.length, emailWanted: result.value.emailWanted });
});
