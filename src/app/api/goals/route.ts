import { ok } from '@/lib/api';
import { forbidden, guard } from '@/lib/api-auth';
import { can } from '@/lib/auth/policy';
import { getGoals, getGoalsForMentee, getPendingGoalsForMentor, getPerson } from '@/lib/db';
import type { Goal } from '@/lib/types';
import { withStore } from '@/lib/api-scope';

const decorate = (g: Goal) => ({ ...g, mentee: getPerson(g.menteeId) ?? null });

/**
 * GET /api/goals?mentorId=… (pending queue) | ?menteeId=… (own goals)
 *
 * A caller may always read their own goals or their own pending queue. Any
 * other id, or the unfiltered list of every goal on the platform, is
 * oversight data gated behind `programme.view` and confined to the caller's
 * own programme — without this, any signed-in mentee could call this with no
 * query string and read every goal's title and detail across every pairing
 * and every programme.
 */
export const GET = withStore(async (request: Request) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { role, user } = auth.auth;
  const url = new URL(request.url);
  const mentorId = url.searchParams.get('mentorId');
  const menteeId = url.searchParams.get('menteeId');
  const targetId = mentorId ?? menteeId;
  const isSelf = targetId === user.id;

  if (!isSelf && !can(role, 'programme.view')) return forbidden();

  let rows = mentorId
    ? getPendingGoalsForMentor(mentorId)
    : menteeId
      ? getGoalsForMentee(menteeId)
      : getGoals();

  if (!isSelf) {
    // Oversight is confined to the caller's own programme (admins excepted),
    // same tenant boundary every other roster read enforces.
    rows = rows.filter((g) => {
      if (role === 'admin') return true;
      return getPerson(g.menteeId)?.programmeId === user.programmeId;
    });
  }

  return ok({ items: rows.map(decorate), total: rows.length });
});
