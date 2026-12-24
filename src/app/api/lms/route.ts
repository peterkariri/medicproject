import { ok } from '@/lib/api';
import { forbidden, guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { can } from '@/lib/auth/policy';
import { SETS } from '@/lib/data/hydrate';
import { adminView, mentorView, menteeView } from '@/lib/lms';

/**
 * GET /api/lms — the caller's own learning modules.
 *
 * An admin gets both tracks to build; a mentor their SYPs' track with each
 * SYP's progress; an SYP their own track, locked stages as a title only.
 * Nobody can ask for someone else's: there is no id to pass.
 */
export const GET = withStore(async () => {
  const auth = await guard(undefined, SETS.lms);
  if (!auth.ok) return auth.response;
  const { role, user } = auth.auth;
  if (can(role, 'lms.author')) return ok({ role: 'admin', ...adminView() });
  if (can(role, 'lms.guide')) return ok({ role: 'mentor', ...mentorView(user.id) });
  if (can(role, 'lms.learn')) return ok({ role: 'mentee', ...menteeView(user.id) });
  return forbidden('Learning tracks are for admins, mentors and SYPs.');
});
