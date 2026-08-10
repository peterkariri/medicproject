import { badRequest, created, readJson } from '@/lib/api';
import { hydrate } from '@/lib/data/hydrate';
import { register } from '@/lib/auth/service';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { isRole } from '@/lib/roles';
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
  if (!isRole(body.role)) return badRequest('Choose a valid role.');

  const result = await register({
    name: body.name,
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
});
