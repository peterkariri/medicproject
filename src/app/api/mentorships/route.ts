import { ok } from '@/lib/api';
import { forbidden, guard } from '@/lib/api-auth';
import { can } from '@/lib/auth/policy';
import {
  getAtRiskMentorships,
  getMentorships,
  getMentorshipsForMentee,
  getMentorshipsForMentor,
  getPerson,
  programmeSnapshot,
  scopeOf,
} from '@/lib/db';
import { computeHealth, riskSummary } from '@/lib/health';
import type { Mentorship } from '@/lib/types';
import { withStore } from '@/lib/api-scope';

function decorate(m: Mentorship) {
  const health = computeHealth(m);
  return {
    ...m,
    health,
    risk: riskSummary(m, health),
    mentor: getPerson(m.mentorId) ?? null,
    mentee: getPerson(m.menteeId) ?? null,
  };
}

/**
 * GET /api/mentorships
 *   ?mentorId=… | ?menteeId=…  scope to one person
 *   ?atRisk=true               only pairs below the intervention threshold
 *   ?limit=…                   cap the result set
 *
 * The roster (no filter), the at-risk view and anyone else's pairings are
 * oversight data — `programme.view` only, same as the coordinator console.
 * The one exception is a caller asking for their own id: a mentor or mentee
 * may always see their own pairings. Without this split any signed-in
 * mentee could pull the whole platform's mentor/mentee roster, health scores
 * and risk flags — across every programme — just by hitting this endpoint
 * with no query string.
 */
export const GET = withStore(async (request: Request) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { role, user } = auth.auth;
  const url = new URL(request.url);
  const mentorId = url.searchParams.get('mentorId');
  const menteeId = url.searchParams.get('menteeId');
  const atRisk = url.searchParams.get('atRisk') === 'true';
  const limit = Number(url.searchParams.get('limit') ?? '0');

  const targetId = mentorId ?? menteeId;
  const oversight = can(role, 'programme.view');
  const scope = scopeOf({ role, programmeId: user.programmeId });

  if (targetId) {
    const isSelf = targetId === user.id;
    if (!isSelf) {
      if (!oversight) return forbidden();
      const target = getPerson(targetId);
      // Same "deny like missing" principle as guardMentorship: a person in
      // another programme answers empty rather than 403, so this cannot be
      // used to probe which ids exist in a tenant the caller cannot see.
      if (!target || (role !== 'admin' && target.programmeId !== user.programmeId)) {
        return ok({ items: [], total: 0, snapshot: programmeSnapshot(scope) });
      }
    }
  } else if (!oversight) {
    return forbidden();
  }

  let rows: Mentorship[];
  if (atRisk) {
    rows = getAtRiskMentorships(scope).map((r) => r.mentorship);
  } else if (mentorId) {
    rows = getMentorshipsForMentor(mentorId);
  } else if (menteeId) {
    rows = getMentorshipsForMentee(menteeId);
  } else {
    rows = getMentorships(scope).filter((m) => m.status === 'active');
  }

  const items = (limit > 0 ? rows.slice(0, limit) : rows).map(decorate);
  return ok({ items, total: rows.length, snapshot: programmeSnapshot(scope) });
});
