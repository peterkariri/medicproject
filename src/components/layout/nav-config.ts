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
    match: ['/dashboard', '/coordinator', '/institution', '/admin', '/interventions'],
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

  return [dashboard, matchingEngine, ...shared];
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
  const candidates = item.match ?? [item.href];
  return candidates.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
