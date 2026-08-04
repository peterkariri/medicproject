import { badRequest, created, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { getMentorship, getMessages, getThreadsFor, markThreadRead, sendMessage } from '@/lib/db';

/** GET /api/messages?mentorshipId=… — one thread, or every thread for the caller. */
export async function GET(request: Request) {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const mentorshipId = new URL(request.url).searchParams.get('mentorshipId');
  if (!mentorshipId) return ok({ threads: getThreadsFor(auth.auth.user.id) });

  const mentorship = getMentorship(mentorshipId);
  if (!mentorship) return badRequest('Unknown mentorship.');

  return ok({ items: getMessages(mentorshipId), mentorship });
}

/** POST /api/messages — sends a message and lifts the pairing's engagement. */
export async function POST(request: Request) {
  const auth = await guard('workspace.participate');
  if (!auth.ok) return auth.response;

  const body = await readJson<{ mentorshipId?: string; body?: string }>(request);
  if (!body?.mentorshipId || !body?.body?.trim()) {
    return badRequest('`mentorshipId` and a message body are required.');
  }

  const message = await sendMessage({
    mentorshipId: body.mentorshipId,
    authorId: auth.auth.user.id,
    body: body.body.trim(),
  });
  return message ? created(message) : badRequest('Unknown mentorship.');
}

/** PATCH /api/messages — marks a thread read for the caller. */
export async function PATCH(request: Request) {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const body = await readJson<{ mentorshipId?: string }>(request);
  if (!body?.mentorshipId) return badRequest('`mentorshipId` is required.');

  return ok({ items: await markThreadRead(body.mentorshipId, auth.auth.user.id) });
}
