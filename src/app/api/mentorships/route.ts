import { ok } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import {
  getAtRiskMentorships,
  getMentorships,
  getMentorshipsForMentee,
  getMentorshipsForMentor,
  getPerson,
  programmeSnapshot,
  ALL_PROGRAMMES,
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
 */
export const GET = withStore(async (request: Request) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const mentorId = url.searchParams.get('mentorId');
  const menteeId = url.searchParams.get('menteeId');
  const atRisk = url.searchParams.get('atRisk') === 'true';
  const limit = Number(url.searchParams.get('limit') ?? '0');

  let rows: Mentorship[];
  if (atRisk) {
    rows = getAtRiskMentorships(ALL_PROGRAMMES).map((r) => r.mentorship);
  } else if (mentorId) {
    rows = getMentorshipsForMentor(mentorId);
  } else if (menteeId) {
    rows = getMentorshipsForMentee(menteeId);
  } else {
    rows = getMentorships(ALL_PROGRAMMES).filter((m) => m.status === 'active');
  }

  const items = (limit > 0 ? rows.slice(0, limit) : rows).map(decorate);
  return ok({ items, total: rows.length, snapshot: programmeSnapshot(ALL_PROGRAMMES) });
});
