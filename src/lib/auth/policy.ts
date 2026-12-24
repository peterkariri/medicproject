import { ROLE_HOME } from '../roles';
import type { Role } from '../types';

/**
 * Role-based authorization.
 *
 * One table drives everything: the middleware guard, the navigation, and the
 * API route checks. Adding a screen means adding it here once.
 */

export type Permission =
  | 'programme.view'
  | 'programme.intervene'
  | 'matching.view'
  | 'matching.approve'
  | 'institution.view'
  | 'platform.admin'
  | 'roadmap.edit'
  | 'goals.decide'
  | 'goals.submit'
  | 'workspace.participate'
  | 'research.manage'
  | 'roster.import'
  | 'impersonate'
  /** Build the General and WMW learning tracks. */
  | 'lms.author'
  /** Work through one's own track. */
  | 'lms.learn'
  /** Follow one's own mentees through their track: open or sign off a stage. */
  | 'lms.guide'
  /** Per-mentor module completion and attendance. */
  | 'lms.stats'
  /** Send a broadcast to the roles below one's own (see `@/lib/broadcasts`). */
  | 'broadcast.send';

const PERMISSIONS: Record<Role, Permission[]> = {
  // Matching is a coordinator activity done *to* a mentee, not *by* one — a
  // mentee doesn't rank or choose their own mentor, so they get no view into
  // the engine, only into whichever pairing a coordinator has approved.
  mentee: ['roadmap.edit', 'goals.submit', 'workspace.participate', 'research.manage', 'lms.learn'],
  // Mentors don't do the matching either — they're matched. Same reasoning
  // as mentee: no `matching.view`.
  mentor: ['goals.decide', 'workspace.participate', 'research.manage', 'roadmap.edit', 'lms.guide', 'broadcast.send'],
  coordinator: [
    'programme.view',
    'programme.intervene',
    'matching.view',
    'matching.approve',
    'roster.import',
    'workspace.participate',
    'lms.stats',
    'broadcast.send',
  ],
  // Institutions oversee outcomes, not the matching mechanics.
  institution: ['institution.view', 'programme.view'],
  admin: [
    'platform.admin',
    'programme.view',
    'programme.intervene',
    'matching.view',
    'matching.approve',
    'institution.view',
    'workspace.participate',
    'research.manage',
    'roadmap.edit',
    'goals.decide',
    'roster.import',
    'impersonate',
    'lms.stats',
    'lms.author',
    'broadcast.send',
  ],
};

export function can(role: Role, permission: Permission): boolean {
  return PERMISSIONS[role].includes(permission);
}

/** Route prefixes that only some roles may open. Everything else is shared. */
const ROUTE_RULES: { prefix: string; roles: Role[] }[] = [
  { prefix: '/coordinator', roles: ['coordinator', 'admin'] },
  { prefix: '/interventions', roles: ['coordinator', 'admin'] },
  { prefix: '/institution', roles: ['institution', 'admin'] },
  { prefix: '/admin', roles: ['admin'] },
  { prefix: '/dashboard', roles: ['mentee', 'mentor'] },
  // The engine that ranks and assigns mentors is a coordinator tool. Mentors
  // and mentees see the pairing it produces, on their own dashboard, once a
  // coordinator has approved it — never the console that makes it.
  { prefix: '/matching', roles: ['coordinator', 'admin'] },
  // Learning tracks: admins build them, PFs read them, SYPs work through them,
  // mentors follow their own SYPs, and programme staff see how every group is
  // getting on.
  { prefix: '/roadmap/learning', roles: ['mentor', 'mentee', 'coordinator', 'admin'] },
  { prefix: '/roadmap/stats', roles: ['coordinator', 'admin'] },
];

export function canOpen(role: Role, pathname: string): boolean {
  const rule = ROUTE_RULES.find(
    (r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`),
  );
  return rule ? rule.roles.includes(role) : true;
}

/** Where to send someone who lands on a console they cannot open. */
export const homeFor = (role: Role) => ROLE_HOME[role];

/** Every authenticated area of the product. Used by the middleware matcher. */
export const PROTECTED_PREFIXES = [
  '/dashboard',
  '/roadmap',
  '/matching',
  '/workspace',
  '/intelligence',
  '/network',
  '/coordinator',
  '/interventions',
  '/institution',
  '/admin',
  '/support',
  '/archive',
  '/search',
  '/people',
  '/settings',
  '/messages',
];

export const isProtectedPath = (pathname: string) =>
  PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
