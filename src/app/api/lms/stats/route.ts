import { ok } from '@/lib/api';
import { withStore } from '@/lib/api-scope';
import { scopeOf } from '@/lib/db';
import { mentorStats, summarise } from '@/lib/lms';
import { guardLms } from '@/lib/lms-api';

/**
 * GET /api/lms/stats — per-mentor module completion and attendance.
 *
 * Coordinators see their own programme; admins every programme (`scopeOf`),
 * in the cohort year being shown.
 */
export const GET = withStore(async () => {
  const auth = await guardLms('lms.stats');
  if (!auth.ok) return auth.response;
  const { role, user } = auth.auth;
  const mentors = mentorStats(scopeOf({ role, programmeId: user.programmeId }));
  return ok({ summary: summarise(mentors), mentors });
});
