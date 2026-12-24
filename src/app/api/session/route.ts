import { badRequest, ok, readJson } from '@/lib/api';
import { forbidden, guard } from '@/lib/api-auth';
import { can } from '@/lib/auth/policy';
import { parseViewAs } from '@/lib/auth/session';
import { setViewAs } from '@/lib/auth/store';
import { getPerson, roleHasPeople } from '@/lib/db';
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
 *   `{ role }`      that role's console, as its first person
 *   `{ personId }`  exactly that person's console
 *   `{ role: null }` back to the admin's own console
 *
 * The underlying account never changes, and while previewing nothing can be
 * saved (see `withStore`).
 */
export const PUT = withStore(async (request: Request) => {
  // The account's own role, not the previewed one: an admin viewing a
  // mentor's console must still be able to switch, or come back.
  const auth = await guard();
  if (!auth.ok) return auth.response;
  if (!can(auth.auth.account.role, 'impersonate')) return forbidden();

  const body = await readJson<{ role?: unknown; personId?: unknown }>(request);

  let viewAs: string | null;
  if (typeof body?.personId === 'string') {
    const person = getPerson(body.personId);
    if (!person || person.role === 'admin') return badRequest('Choose someone who is not an admin.');
    viewAs = `${person.role}:${person.id}`;
  } else {
    const next = body?.role;
    if (next !== null && !isRole(next)) {
      return badRequest('Provide a valid role or person, or null to return to your own console.');
    }
    // A role preview shows a real person holding it: with none, there is
    // nothing to preview, so refuse here rather than let the next page crash.
    if (next !== null && !roleHasPeople(next)) {
      return badRequest(`There's no one with the ${ROLE_LABELS[next]} role yet to preview.`);
    }
    viewAs = next;
  }

  const session = await setViewAs(auth.auth.session.id, viewAs);
  if (!session) return badRequest('That session has expired. Sign in again.');

  const view = parseViewAs(session.viewAs);
  return ok({ role: view?.role ?? auth.auth.account.role, viewAs: session.viewAs });
});
