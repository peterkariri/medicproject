'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';
import type { Person, Role } from '@/lib/types';
import { AccountMenu } from './AccountMenu';
import { ThemeToggle } from './ThemeToggle';
import { isActive, primaryNav, secondaryNav, type NavItem } from './nav-config';

/**
 * Fixed 280px glassmorphic sidebar (desktop only), per the layout spec.
 */
export function Sidebar({
  role,
  user,
  accountRole,
  accountEmail,
  impersonating,
  onOpenCoach,
}: {
  role: Role;
  user: Person;
  accountRole: Role;
  accountEmail: string;
  impersonating: boolean;
  onOpenCoach?: () => void;
}) {
  const pathname = usePathname();
  const items = primaryNav(role);

  return (
    <aside className="glass-panel fixed left-0 top-0 z-40 hidden h-screen w-[280px] flex-col gap-base border-y-0 border-l-0 border-r p-gutter shadow-md md:flex">
      <div className="mb-8 mt-2 flex items-center gap-3 px-2">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
          <Icon name="local_hospital" filled />
        </span>
        <div className="min-w-0">
          <p className="truncate text-headline-md font-bold leading-tight text-primary">Global Health</p>
          <p className="text-label-sm text-on-surface-variant">Career Intelligence</p>
        </div>
      </div>

      <nav aria-label="Primary" className="flex flex-1 flex-col gap-2">
        {items.map((item) => (
          <SidebarLink key={item.href} item={item} active={isActive(item, pathname)} />
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-4">
        <button
          type="button"
          onClick={onOpenCoach}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-label-md font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary/90"
        >
          <Icon name="psychology" size={20} filled />
          Ask AI Coach
        </button>

        <div className="flex flex-col gap-1 border-t border-outline-variant/30 pt-4">
          {secondaryNav.map((item) => (
            <SidebarLink key={item.href} item={item} active={isActive(item, pathname)} compact />
          ))}
        </div>

        <div className="flex items-center gap-2 border-t border-outline-variant/30 pt-3">
          <div className="min-w-0 flex-1">
            <AccountMenu
              role={role}
              user={user}
              accountRole={accountRole}
              accountEmail={accountEmail}
              impersonating={impersonating}
            />
          </div>
          <ThemeToggle />
        </div>
      </div>
    </aside>
  );
}

function SidebarLink({
  item,
  active,
  compact,
}: {
  item: NavItem;
  active: boolean;
  compact?: boolean;
}) {
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group flex items-center gap-3 rounded-xl transition-all duration-300',
        compact ? 'px-4 py-2' : 'px-4 py-3',
        active
          ? 'bg-primary-container/10 font-bold text-primary'
          : 'text-on-surface-variant hover:translate-x-1 hover:bg-surface-container-high/50 hover:text-primary',
      )}
    >
      <Icon
        name={item.icon}
        filled={active}
        className="transition-transform group-hover:scale-110"
        size={compact ? 20 : 22}
      />
      <span className={compact ? 'text-label-sm' : 'text-label-md'}>{item.label}</span>
    </Link>
  );
}
