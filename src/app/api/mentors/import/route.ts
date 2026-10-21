import { guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { importApplicants } from '@/lib/data/import-applicants';

export const POST = withStore(async (request: Request) => {
  // Coordinators and admins only. This was 'programme.view', which the
  // institution role also holds — read access to a programme is not the
  // right to add people to it.
  const auth = await guard('roster.import');
  if (!auth.ok) return auth.response;

  const limited = rateLimit(request, LIMITS.bulkImport, 'mentors-import', auth.auth.account.id);
  if (limited) return limited;

  return importApplicants(request, auth.auth, 'mentor');
});
