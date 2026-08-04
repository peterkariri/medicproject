import { badRequest, created, notFound, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { endCall, startCall } from '@/lib/db';
import { computeHealth } from '@/lib/health';

/** POST /api/calls — opens a video session for a pairing. */
export async function POST(request: Request) {
  const auth = await guard('workspace.participate');
  if (!auth.ok) return auth.response;

  const body = await readJson<{ mentorshipId?: string }>(request);
  if (!body?.mentorshipId) return badRequest('`mentorshipId` is required.');

  const call = await startCall(body.mentorshipId, auth.auth.user.id);
  return call ? created(call) : notFound('Mentorship not found');
}

/**
 * PATCH /api/calls — ends the session. This books it against the plan and
 * completes the scheduled meeting, so the health score moves immediately.
 */
export async function PATCH(request: Request) {
  const auth = await guard('workspace.participate');
  if (!auth.ok) return auth.response;

  const body = await readJson<{ callId?: string }>(request);
  if (!body?.callId) return badRequest('`callId` is required.');

  const result = await endCall(body.callId);
  if (!result) return notFound('That session has already ended.');

  return ok({ call: result.call, health: computeHealth(result.mentorship) });
}
