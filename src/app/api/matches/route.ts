import { badRequest, conflict, created, ok, readJson } from '@/lib/api';
import { guard, noSuchRecord } from '@/lib/api-auth';
import { approveMatch, getMentorships, getPeopleByRole, getPerson } from '@/lib/db';
import { rankMentors } from '@/lib/matching';
import { withStore } from '@/lib/api-scope';

/**
 * GET /api/matches?menteeId=…&limit=…
 * Returns the ranked mentor shortlist, each entry carrying the reasoning that
 * produced its score.
 *
 * The mentor pool is confined to the mentee's own programme (mirroring
 * `approveMatch`, which refuses to pair across programmes outright) — a
 * coordinator's shortlist should never include, or let them approve, a
 * mentor who belongs to a different tenant. Same for the mentee itself: a
 * coordinator only sees shortlists for mentees in their own programme.
 */
export const GET = withStore(async (request: Request) => {
  const auth = await guard('matching.view');
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const menteeId = url.searchParams.get('menteeId');
  const limit = Number(url.searchParams.get('limit') ?? '5');

  if (!menteeId) return badRequest('`menteeId` is required.');
  const mentee = getPerson(menteeId);
  if (!mentee) return badRequest(`Unknown mentee: ${menteeId}`);
  if (auth.auth.role !== 'admin' && mentee.programmeId !== auth.auth.user.programmeId) {
    return noSuchRecord('mentee');
  }

  const results = rankMentors(
    mentee,
    getPeopleByRole(mentee.programmeId, 'mentor'),
    getMentorships(mentee.programmeId),
    limit,
  );

  return ok({
    mentee,
    items: results.map((r) => ({ ...r, mentor: getPerson(r.mentorId) ?? null })),
  });
});

/** POST /api/matches — approves a pairing and opens the mentorship. */
export const POST = withStore(async (request: Request) => {
  const auth = await guard('matching.approve');
  if (!auth.ok) return auth.response;

  const body = await readJson<{
    menteeId?: string;
    mentorId?: string;
    score?: number;
    overrideReason?: string;
    /** Names the mentee's current mentorship, turning this into an explicit reassignment. */
    reassignFromMentorshipId?: string;
  }>(request);
  if (!body?.menteeId || !body?.mentorId) {
    return badRequest('`menteeId` and `mentorId` are required.');
  }

  // The approver is taken from the session, never from the request body — a
  // decision record whose author the caller can set is not an audit trail.
  const result = await approveMatch(body.menteeId, body.mentorId, body.score ?? 0, {
    decidedBy: auth.auth.user.id,
    overrideReason: body.overrideReason?.trim() || null,
    reassignFromMentorshipId: body.reassignFromMentorshipId,
  });

  if (!result.ok) {
    switch (result.reason) {
      case 'not-found':
        return badRequest('Unknown mentee or mentor.');
      case 'cross-programme':
        return badRequest('Mentee and mentor belong to different programmes.');
      case 'cross-category':
        return badRequest(
          'This SYP and mentor applied to different programmes (General and Women Mentoring Women). Pair each within their own.',
        );
      case 'mentor-at-capacity':
        return conflict(
          `This mentor is already at capacity (${result.capacityUsed} of ${result.capacityTotal}).`,
        );
      case 'mentee-already-paired':
        return conflict(
          `This mentee already has an active mentorship (${result.existingMentorshipId}). ` +
            'Pass `reassignFromMentorshipId` to close it and reassign instead of leaving both active.',
        );
    }
  }

  // Overriding the engine is allowed, but it has to be justified: an
  // unexplained override is indistinguishable from bias when the programme is
  // audited later. The record is written first so nothing is lost, and the
  // response tells the client what is missing.
  return created({
    ...result,
    requiresJustification:
      result.record.decisionType === 'manual-override' && !result.record.overrideReason,
  });
});
