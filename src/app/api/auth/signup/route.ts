import { badRequest, created, readJson } from '@/lib/api';
import { hydrate } from '@/lib/data/hydrate';
import { register } from '@/lib/auth/service';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { isSelfServiceRole } from '@/lib/roles';
import type { Specialty } from '@/lib/types';
import { withStore } from '@/lib/api-scope';

/** POST /api/auth/signup — creates the account and emails a verification code. */
export const POST = withStore(async (request: Request) => {
  // Anonymous account creation writes a `people` row that shows up in global
  // search, so it is capped per caller.
  const limited = rateLimit(request, LIMITS.signup, 'signup');
  if (limited) return limited;

  await hydrate();

  const body = await readJson<{
    name?: string;
    email?: string;
    password?: string;
    role?: string;
    specialty?: Specialty;
    stage?: string;
    institutionId?: string;
    location?: string;
    title?: string;
  }>(request);
  if (!body?.name || !body?.email || !body?.password) {
    return badRequest('Name, email and password are required.');
  }
  // Honeypot to catch bots: a hidden header that should be empty.
  if ((request.headers.get('x-honeypot') || '') !== '') {
    return badRequest('Bot detected');
  }

  // Verify recaptcha token when configured
  const { verifyRecaptcha } = await import('@/lib/recaptcha');
  const recaptchaOk = await verifyRecaptcha((body as any).recaptchaToken);
  if (!recaptchaOk) return badRequest('Bot protection failed.');

  const { validateEmail, validatePassword, sanitizeString } = await import('@/lib/validation');
  if (!validateEmail(body.email) || !validatePassword(body.password)) {
    return badRequest('Email or password does not meet requirements.');
  }
  if (!isSelfServiceRole(body.role)) return badRequest('Choose a valid role.');

  try {
    const result = await register({
      name: sanitizeString(body.name, 200),
      email: body.email,
      password: body.password,
      role: body.role,
      specialty: body.specialty,
      stage: body.stage,
      institutionId: body.institutionId,
      location: body.location,
      title: body.title,
    });

    if (!result.ok) return badRequest(result.error);
    return created(result);
  } catch (err: any) {
    // Log full error server-side for diagnostics.
    console.error('[api/auth/signup] unexpected error:', err);
    // `x-debug: true` echoes the exception message back to the caller —
    // useful while developing, but the header is caller-controlled, so in
    // production it would let any anonymous request read internal error
    // detail (DB errors, stack-trace-adjacent strings, internal paths).
    // Gate it to non-production the same way the rest of the app treats
    // NODE_ENV as the trust boundary for diagnostic surfaces.
    const debug =
      process.env.NODE_ENV !== 'production' &&
      String(request.headers.get('x-debug') || '').toLowerCase() === 'true';
    if (debug) {
      return new Response(JSON.stringify({ error: 'Internal server error', detail: String(err?.message ?? err) }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500 });
  }
});
