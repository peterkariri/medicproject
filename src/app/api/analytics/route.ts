import { ok } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { analytics, getInstitution, programmeSnapshot, scopeOf } from '@/lib/db';
import { withStore } from '@/lib/api-scope';

/**
 * GET /api/analytics?institutionId=… — every chart series the app renders.
 *
 * Programme-wide aggregates and the institution breakdown are oversight data,
 * not something an individual mentee or mentor is entitled to. `programme.view`
 * is also held by `coordinator` and `institution`, not only `admin` — so the
 * snapshot has to be confined to the caller's own programme (`scopeOf`), not
 * `ALL_PROGRAMMES`, or a coordinator in one programme would get every other
 * programme's pairing counts and risk figures too.
 */
export const GET = withStore(async (request: Request) => {
  const auth = await guard('programme.view');
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const institutionId = url.searchParams.get('institutionId');

  const scope = scopeOf({ role: auth.auth.role, programmeId: auth.auth.user.programmeId });
  return ok({
    ...analytics,
    snapshot: programmeSnapshot(scope),
    institution: institutionId ? (getInstitution(institutionId) ?? null) : null,
  });
});
