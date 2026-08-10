import { ok } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { getGoals, getGoalsForMentee, getPendingGoalsForMentor, getPerson } from '@/lib/db';
import type { Goal } from '@/lib/types';
import { withStore } from '@/lib/api-scope';

const decorate = (g: Goal) => ({ ...g, mentee: getPerson(g.menteeId) ?? null });

/** GET /api/goals?mentorId=… (pending queue) | ?menteeId=… (own goals) */
export const GET = withStore(async (request: Request) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const mentorId = url.searchParams.get('mentorId');
  const menteeId = url.searchParams.get('menteeId');

  const rows = mentorId
    ? getPendingGoalsForMentor(mentorId)
    : menteeId
      ? getGoalsForMentee(menteeId)
      : getGoals();

  return ok({ items: rows.map(decorate), total: rows.length });
});
