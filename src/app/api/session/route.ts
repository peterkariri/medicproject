import { badRequest, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { setViewAs } from '@/lib/auth/store';
import { getPeopleByRole, ALL_PROGRAMMES } from '@/lib/db';
import { isRole, ROLE_LABELS } from '@/lib/roles';
import { withStore } from '@/lib/api-scope';

/** GET /api/session — who am I, and which console am I looking at. */
export const GET = withStore(async () => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { account, role, user, impersonating } = auth.auth;
  return ok({
    role,
    user,
    impersonating,
    account: {
      id: account.id,
      email: account.email,
      name: account.name,
      role: account.role,
      twoFactorEnabled: account.twoFactorEnabled,
      lastLoginAt: account.lastLoginAt,
    },
  });
});

/**
 * PUT /api/session — admin-only console preview.
 *
 * This replaces the old open role switcher: only an admin may view another
 * console, the underlying account never changes, and `{ role: null }` returns
 * the admin to their own console.
 */
export const PUT = withStore(async (request: Request) => {
  const auth = await guard('impersonate');
  if (!auth.ok) return auth.response;

  const body = await readJson<{ role?: unknown }>(request);
  const next = body?.role;

  if (next !== null && !isRole(next)) {
    return badRequest('Provide a valid role, or null to return to your own console.');
  }

  // Impersonation previews a real person holding that role — `getIdentityFor`
  // has to find one. With none, there is nothing to preview: refuse here,
  // server-side, rather than let the next page load discover it by crashing.
  if (next !== null && getPeopleByRole(ALL_PROGRAMMES, next).length === 0) {
    return badRequest(`There's no one with the ${ROLE_LABELS[next]} role yet to preview.`);
  }

  const session = await setViewAs(auth.auth.session.id, next === null ? null : next);
  if (!session) return badRequest('That session has expired. Sign in again.');

  return ok({ role: session.viewAs ?? auth.auth.account.role, viewAs: session.viewAs });
});
