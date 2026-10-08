import { badRequest } from '@/lib/api';

/**
 * POST /api/auth/signup — closed.
 *
 * Applications arrive through the call for applications (a Google Form) and
 * are imported by an admin, not posted here. Leaving this open would be a
 * second, unwatched way into the review queue — one that bypasses the
 * selection the published criteria describe.
 *
 * The machinery behind it is unchanged: `createApplication`,
 * `approveApplication` and the admin queue all still exist, and are fed by
 * the roster import instead.
 */
export const POST = async () =>
  badRequest(
    'Applications are not taken here. Mentors and mentees apply through the current call for applications — see /contact.',
  );
