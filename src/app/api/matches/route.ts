import { badRequest, created, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { approveMatch, getMentorships, getPeopleByRole, getPerson } from '@/lib/db';
import { rankMentors } from '@/lib/matching';
import { withStore } from '@/lib/api-scope';

/**
 * GET /api/matches?menteeId=…&limit=…
 * Returns the ranked mentor shortlist, each entry carrying the reasoning that
 * produced its score.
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

  const results = rankMentors(mentee, getPeopleByRole('mentor'), getMentorships(), limit);

  return ok({
    mentee,
    items: results.map((r) => ({ ...r, mentor: getPerson(r.mentorId) ?? null })),
  });
});

/** POST /api/matches — approves a pairing and opens the mentorship. */
export const POST = withStore(async (request: Request) => {
  const auth = await guard('matching.approve');
  if (!auth.ok) return auth.response;

  const body = await readJson<{ menteeId?: string; mentorId?: string; score?: number }>(request);
  if (!body?.menteeId || !body?.mentorId) {
    return badRequest('`menteeId` and `mentorId` are required.');
  }

  const result = await approveMatch(body.menteeId, body.mentorId, body.score ?? 0);
  return result ? created(result) : badRequest('Unknown mentee or mentor.');
});
