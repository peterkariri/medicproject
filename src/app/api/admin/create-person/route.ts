import { badRequest, created, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { createPerson } from '@/lib/db';
import { activateUser, createUser, getUserByEmail, setTwoFactor } from '@/lib/auth/store';
import { DEMO_PROGRAMME_ID } from '@/lib/seed';
import { withStore } from '@/lib/api-scope';

/**
 * POST /api/admin/create-admin — provisions another platform admin.
 *
 * Deliberately not reachable from the public signup form: `role: 'admin'`
 * is never one of the choices a self-registering visitor can pick, because
 * that would let anyone grant themselves platform-wide access. This route is
 * the sanctioned path instead — gated behind `platform.admin`, so only an
 * existing admin can create the next one.
 *
 * The account is activated immediately (`status: 'active'`, `emailVerified:
 * true`, `twoFactorEnabled: false`) rather than left `pending-verification`
 * like a normal signup: this platform has no email delivery configured, so a
 * verification code would never arrive and the account would be permanently
 * stuck. The admin creating it has already vouched for who it's for.
 */
export const POST = withStore(async (request: Request) => {
  const auth = await guard('platform.admin');
  if (!auth.ok) return auth.response;

  const body = await readJson<{ name?: string; email?: string; password?: string }>(request);
  if (!body?.name?.trim() || !body?.email || !body?.password) {
    return badRequest('Name, email and password are required.');
  }

  const { validateEmail, validatePassword, sanitizeString } = await import('@/lib/validation');
  if (!validateEmail(body.email)) return badRequest('Enter a valid email address.');
  if (!validatePassword(body.password)) {
    return badRequest('Password must be at least 10 characters.');
  }

  if (await getUserByEmail(body.email.trim().toLowerCase())) {
    return badRequest('An account already exists for that email.');
  }

  const name = sanitizeString(body.name, 200);
  const person = await createPerson({
    name,
    role: 'admin',
    programmeId: DEMO_PROGRAMME_ID,
    title: 'Platform Admin',
    email: body.email.trim().toLowerCase(),
  });

  const user = await createUser({
    email: person.email,
    name,
    role: 'admin',
    personId: person.id,
    password: body.password,
  });
  await activateUser(user.id);
  await setTwoFactor(user.id, false);

  return created({ id: user.id, email: user.email, name: user.name });
});
