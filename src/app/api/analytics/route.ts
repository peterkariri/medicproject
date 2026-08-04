import { ok } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { analytics, getInstitution, programmeSnapshot } from '@/lib/db';

/** GET /api/analytics?institutionId=… — every chart series the app renders. */
export async function GET(request: Request) {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const institutionId = url.searchParams.get('institutionId');

  return ok({
    ...analytics,
    snapshot: programmeSnapshot(),
    institution: institutionId ? (getInstitution(institutionId) ?? null) : null,
  });
}
