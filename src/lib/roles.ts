import { ROLES, type Role } from './types';

/**
 * Role constants shared by client and server.
 *
 * These live outside `session.ts` on purpose: that module imports
 * `next/headers`, which cannot be pulled into a client component, and the
 * sidebar, top bar and role switcher all need these labels.
 */

export const ROLE_COOKIE = 'ghmp-role';
export const DEFAULT_ROLE: Role = 'mentee';

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as string[]).includes(value);
}

/**
 * Roles someone may *request* for themselves through the public signup form.
 *
 * There is no public signup form: applications arrive through the call for
 * applications and are imported by an admin. This list is what stops a row in
 * an imported spreadsheet — or any future caller of `applyForAccount` —
 * asking to be something it should not. Requesting is not granting either
 * way: an application is reviewed, and `approveApplication` is what creates
 * the account.
 *
 * Coordinator and institution stay off it: they are staff positions, filled by
 * invite from someone who already holds one. `admin` is never requestable by
 * any route, so a careless approval cannot hand out the platform.
 *
 * `isRole()` alone only confirms a string is *a* role; it does not confirm it
 * is one a caller may ask to become, which is what this list (and
 * `isSelfServiceRole`) actually gates.
 */
export const SELF_SERVICE_ROLES: Role[] = ['mentee', 'mentor'];

export function isSelfServiceRole(value: unknown): value is Role {
  return isRole(value) && (SELF_SERVICE_ROLES as string[]).includes(value);
}

export const ROLE_LABELS: Record<Role, string> = {
  mentee: 'Mentee',
  mentor: 'Mentor',
  coordinator: 'Programme Coordinator',
  institution: 'Institution',
  admin: 'Platform Admin',
};

/** Where each role lands after sign-in / role switch. */
export const ROLE_HOME: Record<Role, string> = {
  mentee: '/dashboard',
  mentor: '/dashboard',
  coordinator: '/coordinator',
  institution: '/institution',
  admin: '/admin',
};

/**
 * Resolves the post-sign-in destination from an untrusted `?next=` parameter.
 *
 * A bare `startsWith('/')` test is not enough: `//evil.com` and `/\evil.com`
 * both pass it, and the browser reads them as protocol-relative URLs, so an
 * attacker could send `/login?next=//evil.com` and land the user on a cloned
 * site *after* a genuine sign-in. Anything that is not a single-slash relative
 * path falls back to the role's own console.
 */
export function safeNextPath(next: string | undefined | null, role: Role): string {
  if (!next) return ROLE_HOME[role];
  // Reject scheme-relative ("//host"), backslash variants that browsers
  // normalise to "//", control characters, and anything with a scheme.
  const isRelative =
    next.startsWith('/') &&
    !next.startsWith('//') &&
    !next.startsWith('/\\') &&
    // Browsers strip tabs and newlines before parsing a URL, so a value
    // like "/\t/evil.com" collapses to "//evil.com".
    // eslint-disable-next-line no-control-regex
    !/[\u0000-\u001f\u007f]/.test(next);

  return isRelative ? next : ROLE_HOME[role];
}
