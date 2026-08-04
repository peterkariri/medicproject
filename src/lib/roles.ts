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
