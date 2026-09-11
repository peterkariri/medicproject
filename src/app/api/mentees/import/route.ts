import { guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { importApplicants } from '@/lib/data/import-applicants';

export const POST = withStore(async (request: Request) => {
  const auth = await guard('programme.view');
  if (!auth.ok) return auth.response;

  const limited = rateLimit(request, LIMITS.bulkImport, 'mentees-import', auth.auth.account.id);
  if (limited) return limited;

  return importApplicants(request, auth.auth, 'mentee');
});
