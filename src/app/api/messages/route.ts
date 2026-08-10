import { badRequest, created, ok, readJson } from '@/lib/api';
import { guard, guardMentorship } from '@/lib/api-auth';
import { SETS } from '@/lib/data/hydrate';
import { getMessages, getThreadsFor, markThreadRead, sendMessage } from '@/lib/db';
import { withStore } from '@/lib/api-scope';

/** GET /api/messages?mentorshipId=… — one thread, or every thread for the caller. */
export const GET = withStore(async (request: Request) => {
  const auth = await guard(undefined, SETS.messaging);
  if (!auth.ok) return auth.response;

  const mentorshipId = new URL(request.url).searchParams.get('mentorshipId');
  if (!mentorshipId) return ok({ threads: getThreadsFor(auth.auth.user.id) });

  // Message bodies are private to the pairing — oversight roles do not get them.
  const scoped = await guardMentorship(mentorshipId, { collections: SETS.messaging });
  if (!scoped.ok) return scoped.response;

  return ok({ items: getMessages(mentorshipId), mentorship: scoped.mentorship });
});

/** POST /api/messages — sends a message and lifts the pairing's engagement. */
export const POST = withStore(async (request: Request) => {
  const body = await readJson<{ mentorshipId?: string; body?: string }>(request);

  const scoped = await guardMentorship(body?.mentorshipId, {
    permission: 'workspace.participate',
    collections: SETS.messaging,
  });
  if (!scoped.ok) return scoped.response;

  if (!body?.body?.trim()) return badRequest('A message body is required.');

  const message = await sendMessage({
    mentorshipId: scoped.mentorship.id,
    authorId: scoped.auth.user.id,
    body: body.body.trim(),
  });
  return message ? created(message) : badRequest('Unknown mentorship.');
});

/** PATCH /api/messages — marks a thread read for the caller. */
export const PATCH = withStore(async (request: Request) => {
  const body = await readJson<{ mentorshipId?: string }>(request);

  const scoped = await guardMentorship(body?.mentorshipId, { collections: SETS.messaging });
  if (!scoped.ok) return scoped.response;

  return ok({ items: await markThreadRead(scoped.mentorship.id, scoped.auth.user.id) });
});
