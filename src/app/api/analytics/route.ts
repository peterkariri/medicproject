import { ok } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { analytics, getInstitution, programmeSnapshot, ALL_PROGRAMMES } from '@/lib/db';
import { withStore } from '@/lib/api-scope';

/**
 * GET /api/analytics?institutionId=… — every chart series the app renders.
 *
 * Programme-wide aggregates and the institution breakdown are oversight data,
 * not something an individual mentee or mentor is entitled to.
 */
export const GET = withStore(async (request: Request) => {
  const auth = await guard('programme.view');
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const institutionId = url.searchParams.get('institutionId');

  return ok({
    ...analytics,
    snapshot: programmeSnapshot(ALL_PROGRAMMES),
    institution: institutionId ? (getInstitution(institutionId) ?? null) : null,
  });
});
