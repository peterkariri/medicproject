import { badRequest, created, readJson } from '@/lib/api';
import { withStore } from '@/lib/api-scope';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { applyForAccount } from '@/lib/auth/service';
import { isSelfServiceRole, SELF_SERVICE_ROLES } from '@/lib/roles';
import { verifyRecaptcha } from '@/lib/recaptcha';

/**
 * POST /api/auth/signup — applies for an account.
 *
 * This endpoint used to reject every request, back when the only route to a
 * login was an admin-issued invite. It now records an application, and that
 * is all it does: no `Person`, no `User`, no session. An admin reviewing the
 * queue is what creates the account (`approveApplication`).
 *
 * The role here is a *request*. `isSelfServiceRole` keeps the public form's
 * offering to mentee and mentor, and `applyForAccount` re-checks it rather
 * than trusting this route — someone posting `role: "admin"` straight at the
 * API must not even reach the queue, where an admin skimming applications
 * might approve it without noticing what was asked for.
 */
export const POST = withStore(async (request: Request) => {
  const limited = rateLimit(request, LIMITS.signup, 'signup');
  if (limited) return limited;

  const body = await readJson<{
    name?: string;
    email?: string;
    password?: string;
    role?: unknown;
    institutionName?: string;
    specialty?: string;
    stage?: string;
    location?: string;
    motivation?: string;
    recaptchaToken?: string;
  }>(request);

  if (!body) return badRequest('Send a JSON body.');
  if (!body.name?.trim() || !body.email?.trim() || !body.password) {
    return badRequest('Name, email and password are required.');
  }
  if (!body.institutionName?.trim()) {
    return badRequest('Tell us where you study or work.');
  }
  if (!isSelfServiceRole(body.role)) {
    return badRequest(`Choose one of: ${SELF_SERVICE_ROLES.join(', ')}.`);
  }

  // No-op unless RECAPTCHA_SECRET is set, in which case a failed challenge
  // stops here. The rate limiter above is the defence that is always on.
  if (!(await verifyRecaptcha(body.recaptchaToken))) {
    return badRequest('Could not verify that you are human. Try again.');
  }

  const result = await applyForAccount({
    name: body.name,
    email: body.email,
    password: body.password,
    role: body.role,
    institutionName: body.institutionName,
    specialty: body.specialty,
    stage: body.stage,
    location: body.location,
    motivation: body.motivation,
  });

  if (!result.ok) return badRequest(result.error);

  // Deliberately returns no session and no account detail — only that the
  // application landed.
  return created({
    applicationId: result.applicationId,
    message:
      'Your application is with the programme team. You will be able to sign in with the password you just chose once it is approved.',
  });
});
