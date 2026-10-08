import { badRequest, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { approveApplication, rejectApplication } from '@/lib/auth/service';
import { listApplications } from '@/lib/applications';
import type { ApplicationStatus } from '@/lib/types';

const STATUSES: ApplicationStatus[] = ['pending', 'approved', 'rejected'];

/** GET /api/admin/applications?status=pending — the review queue. */
export const GET = withStore(async (request: Request) => {
  const auth = await guard('platform.admin');
  if (!auth.ok) return auth.response;

  const raw = new URL(request.url).searchParams.get('status');
  const status = STATUSES.includes(raw as ApplicationStatus) ? (raw as ApplicationStatus) : undefined;

  const applications = await listApplications(status);

  // The password hash never leaves the server. It exists so approval can
  // create the account without asking the applicant for anything again — no
  // view of this data has a reason to carry it.
  return ok(applications.map(({ passwordHash: _ignored, ...rest }) => rest));
});

/**
 * POST /api/admin/applications — approve or reject one.
 *
 * Approving is the only step in the system that turns an application into a
 * login, so it is gated on `platform.admin` and rate limited per account: a
 * compromised admin session should not be able to mass-approve a flooded
 * queue faster than anyone would notice.
 */
export const POST = withStore(async (request: Request) => {
  const auth = await guard('platform.admin');
  if (!auth.ok) return auth.response;

  const limited = rateLimit(request, LIMITS.adminAccount, 'admin-review-application', auth.auth.account.id);
  if (limited) return limited;

  const body = await readJson<{
    id?: string;
    action?: 'approve' | 'reject';
    role?: 'mentor' | 'mentee' | 'coordinator';
    institutionId?: string;
    note?: string;
  }>(request);

  if (!body?.id) return badRequest('Which application?');
  if (body.action !== 'approve' && body.action !== 'reject') {
    return badRequest('Action must be "approve" or "reject".');
  }

  const reviewer = { id: auth.auth.account.id };

  const result =
    body.action === 'approve'
      ? await approveApplication(body.id, reviewer, {
          role: body.role,
          institutionId: body.institutionId,
          note: body.note,
        })
      : await rejectApplication(body.id, reviewer, body.note);

  if (!result.ok) return badRequest(result.error);
  return ok(result);
});
