import { badRequest, created, notFound, ok, readJson } from '@/lib/api';
import { guard, guardMentorship, noSuchRecord } from '@/lib/api-auth';
import { isParticipant } from '@/lib/auth/access';
import { getCall, getMentorship, joinCall, leaveCall, pingCall } from '@/lib/db';
import { computeHealth } from '@/lib/health';
import { withStore } from '@/lib/api-scope';

/**
 * POST /api/calls — the caller entered the video room. The pair share one call
 * record: the first to arrive opens it and the second joins it.
 */
export const POST = withStore(async (request: Request) => {
  const body = await readJson<{ mentorshipId?: string }>(request);

  // Only the mentor or SYP of this pairing may be in its call.
  const scoped = await guardMentorship(body?.mentorshipId, {
    permission: 'workspace.participate',
  });
  if (!scoped.ok) return scoped.response;
  if (!isParticipant(scoped.mentorship, scoped.auth.user.id)) return noSuchRecord('mentorship');

  const call = await joinCall(scoped.mentorship.id, scoped.auth.user.id);
  return call ? created(call) : notFound('Mentorship not found');
});

/**
 * PATCH /api/calls — `{ callId, action: 'ping' | 'leave' }`.
 *
 * `ping` is the browser's check-in while in the call. `leave` records that the
 * caller left; when nobody is left the call ends and, if the pair were in it
 * together long enough, is booked as a session. Also accepts a POST to
 * `/api/calls/leave` from `navigator.sendBeacon` when the tab is closed.
 */
export const PATCH = withStore(async (request: Request) => {
  const auth = await guard('workspace.participate');
  if (!auth.ok) return auth.response;

  const body = await readJson<{ callId?: string; action?: 'ping' | 'leave' }>(request);
  if (!body?.callId) return badRequest('`callId` is required.');

  // A call id is not a capability: only the pair may report on their call.
  const existing = getCall(body.callId);
  if (!existing) return noSuchRecord('call');
  const mentorship = getMentorship(existing.mentorshipId);
  if (!mentorship || !isParticipant(mentorship, auth.auth.user.id)) return noSuchRecord('call');

  if (body.action === 'ping') {
    const call = await pingCall(existing.id, auth.auth.user.id);
    return call ? ok({ call }) : notFound('You are not in that call.');
  }

  const result = await leaveCall(existing.id, auth.auth.user.id);
  if (!result) return noSuchRecord('call');
  return ok({
    call: result.call,
    health: result.mentorship ? computeHealth(result.mentorship) : null,
  });
});
