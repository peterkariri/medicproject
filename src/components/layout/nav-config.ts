import type { IconName } from '@/components/ui/Icon';
import { ROLE_HOME } from '@/lib/roles';
import type { Role } from '@/lib/types';

export interface NavItem {
  label: string;
  shortLabel: string;
  href: string;
  icon: IconName;
  /** Additional path prefixes that should mark this item active. */
  match?: string[];
  /**
   * Paths that mark this item active only on an exact hit, never as a
   * prefix. `/admin` needs this: `/admin/blog` is its own nav item, and a
   * prefix match would light up Dashboard on top of it.
   */
  exact?: string[];
}

/**
 * Every role shares the same core destinations; only the Dashboard target
 * changes, so each persona lands on their own console.
 *
 * Matching Engine is the one exception. It's where a coordinator ranks
 * candidates and assigns a mentor — work done *to* a mentee or mentor, never
 * *by* one, so it only appears for the roles that actually run it. Mentors
 * and mentees see the pairing it produces on their own dashboard once a
 * coordinator has approved it, never the console that makes it (the route
 * itself is also guarded server-side in `matching/page.tsx` — this only
 * controls whether the link is shown).
 */
export function primaryNav(role: Role): NavItem[] {
  const dashboard: NavItem = {
    label: 'Dashboard',
    shortLabel: 'Dashboard',
    href: ROLE_HOME[role],
    icon: 'dashboard',
    // '/admin' exactly, not as a prefix: /admin/blog is its own nav item and
    // must not light up Dashboard instead.
    match: ['/dashboard', '/coordinator', '/institution', '/interventions'],
    exact: ['/admin'],
  };

  const shared: NavItem[] = [
    { label: 'Career Roadmap', shortLabel: 'Roadmap', href: '/roadmap', icon: 'map' },
    { label: 'Meeting Workspace', shortLabel: 'Workspace', href: '/workspace', icon: 'video_chat' },
    { label: 'Intelligence Hub', shortLabel: 'Hub', href: '/intelligence', icon: 'insights' },
    { label: 'Network', shortLabel: 'Network', href: '/network', icon: 'public' },
  ];

  if (role !== 'coordinator' && role !== 'admin') return [dashboard, ...shared];

  const matchingEngine: NavItem = {
    label: 'Matching Engine',
    shortLabel: 'Matching',
    href: '/matching',
    icon: 'diversity_3',
  };

  if (role !== 'admin') return [dashboard, matchingEngine, ...shared];

  // Authoring the public blog is an admin job, so the link only exists for
  // them — the route is guarded server-side in `admin/blog/page.tsx`
  // regardless; this only controls whether it is shown.
  const blog: NavItem = {
    label: 'Blog',
    shortLabel: 'Blog',
    href: '/admin/blog',
    icon: 'edit',
  };

  const people: NavItem = {
    label: 'People',
    shortLabel: 'People',
    href: '/admin/people',
    icon: 'group',
  };

  return [dashboard, people, matchingEngine, ...shared, blog];
}

export const secondaryNav: NavItem[] = [
  { label: 'Messages', shortLabel: 'Messages', href: '/messages', icon: 'send' },
  { label: 'Support', shortLabel: 'Support', href: '/support', icon: 'help_outline' },
  { label: 'Archive', shortLabel: 'Archive', href: '/archive', icon: 'inventory_2' },
];

/** Bottom bar keeps four thumb targets plus an overflow sheet. */
export function mobileNav(role: Role): NavItem[] {
  const primary = primaryNav(role);
  return [primary[0]!, primary[1]!, primary[2]!, primary[3]!];
}

export function isActive(item: NavItem, pathname: string): boolean {
  if (item.exact?.includes(pathname)) return true;
  const candidates = item.match ?? [item.href];
  return candidates.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
