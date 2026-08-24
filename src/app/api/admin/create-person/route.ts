import { badRequest, created, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { createPerson } from '@/lib/db';
import { activateUser, createUser, getUserByEmail, setTwoFactor } from '@/lib/auth/store';
import { isRole } from '@/lib/roles';
import { DEMO_PROGRAMME_ID } from '@/lib/seed';
import { withStore } from '@/lib/api-scope';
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
 * Activated immediately (`status: 'active'`, `emailVerified: true`,
 * `twoFactorEnabled: false`) rather than left `pending-verification` like a
 * normal signup: this platform has no email delivery configured, so a
 * verification code would never arrive and the account would be stuck.
 */
export const POST = withStore(async (request: Request) => {
  const auth = await guard('platform.admin');
  if (!auth.ok) return auth.response;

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
  await activateUser(user.id);
  await setTwoFactor(user.id, false);

  return created({ id: user.id, email: user.email, name: user.name, role: user.role });
});
