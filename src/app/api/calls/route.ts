import { badRequest, created, notFound, ok, readJson } from '@/lib/api';
import { guard, guardMentorship, noSuchRecord } from '@/lib/api-auth';
import { canReadPrivate } from '@/lib/auth/access';
import { endCall, getCall, getMentorship, startCall } from '@/lib/db';
import { computeHealth } from '@/lib/health';
import { withStore } from '@/lib/api-scope';

/** POST /api/calls — opens a video session for a pairing. */
export const POST = withStore(async (request: Request) => {
  const body = await readJson<{ mentorshipId?: string }>(request);

  // Only the mentor or mentee may open a session on their own pairing.
  const scoped = await guardMentorship(body?.mentorshipId, {
    permission: 'workspace.participate',
  });
  if (!scoped.ok) return scoped.response;

  const call = await startCall(scoped.mentorship.id, scoped.auth.user.id);
  return call ? created(call) : notFound('Mentorship not found');
});

/**
 * PATCH /api/calls — ends the session. This books it against the plan and
 * completes the scheduled meeting, so the health score moves immediately.
 */
export const PATCH = withStore(async (request: Request) => {
  const auth = await guard('workspace.participate');
  if (!auth.ok) return auth.response;

  const body = await readJson<{ callId?: string }>(request);
  if (!body?.callId) return badRequest('`callId` is required.');

  // A call id is not a capability: check the pairing behind it is the caller's
  // before letting them close it.
  const existing = getCall(body.callId);
  if (!existing) return noSuchRecord('call');

  const mentorship = getMentorship(existing.mentorshipId);
  if (!mentorship || !canReadPrivate(auth.auth, mentorship)) return noSuchRecord('call');

  const result = await endCall(body.callId);
  if (!result) return notFound('That session has already ended.');

  return ok({ call: result.call, health: computeHealth(result.mentorship) });
});
