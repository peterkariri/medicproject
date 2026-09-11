import { badRequest, created, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { createPerson } from '@/lib/db';
import { createUser, getUserByEmail } from '@/lib/auth/store';
import { isRole } from '@/lib/roles';
import { DEMO_PROGRAMME_ID } from '@/lib/seed';
import { withStore } from '@/lib/api-scope';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import type { Role } from '@/lib/types';

const ROLE_TITLE: Record<Role, string> = {
  mentee: 'Mentee',
  mentor: 'Volunteer Mentor',
  coordinator: 'Programme Coordinator',
  institution: 'Institutional Lead',
  admin: 'Platform Admin',
};

/**
 * POST /api/admin/create-person — admin-provisioned account, any role.
 *
 * Bootstraps roles the public signup form can't (`admin`, deliberately never
 * self-selectable there) and roles that technically could self-register but
 * shouldn't have to wait on it — the coordinator running the matching engine
 * doesn't need to exist only because someone happened to sign up as one.
 * Every account made here is vouched for by the admin creating it, gated
 * behind `platform.admin`.
 *
 * Left `pending-verification`, same as a normal signup — including for
 * `role: 'admin'`. An admin choosing who gets an account is not the same
 * control as that person proving they control the email address it's tied
 * to; skipping the second check would mean anyone holding `platform.admin`
 * (or anyone who compromises an admin session) could mint another fully
 * active, pre-verified admin account with a password of their choosing and
 * no confirmation step at all. `login()` already issues the emailed code the
 * first time this account signs in (same code path pending-verification
 * signups go through), so nothing further is needed here.
 */
export const POST = withStore(async (request: Request) => {
  const auth = await guard('platform.admin');
  if (!auth.ok) return auth.response;

  const limited = rateLimit(request, LIMITS.adminAccount, 'admin-create-person', auth.auth.account.id);
  if (limited) return limited;

  const body = await readJson<{ name?: string; email?: string; password?: string; role?: unknown }>(
    request,
  );
  if (!body?.name?.trim() || !body?.email || !body?.password) {
    return badRequest('Name, email and password are required.');
  }
  if (!isRole(body.role)) return badRequest('Choose a valid role.');

  const { validateEmail, validatePassword, sanitizeString } = await import('@/lib/validation');
  if (!validateEmail(body.email)) return badRequest('Enter a valid email address.');
  if (!validatePassword(body.password)) {
    return badRequest('Password must be at least 10 characters.');
  }

  if (await getUserByEmail(body.email.trim().toLowerCase())) {
    return badRequest('An account already exists for that email.');
  }

  const role = body.role;
  const name = sanitizeString(body.name, 200);
  const person = await createPerson({
    name,
    role,
    programmeId: DEMO_PROGRAMME_ID,
    title: ROLE_TITLE[role],
    email: body.email.trim().toLowerCase(),
  });

  const user = await createUser({
    email: person.email,
    name,
    role,
    personId: person.id,
    password: body.password,
  });

  return created({ id: user.id, email: user.email, name: user.name, role: user.role });
});
