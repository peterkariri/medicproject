'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';
import type { Person, Role } from '@/lib/types';
import { AccountMenu } from './AccountMenu';
import { ThemeToggle } from './ThemeToggle';
import { isActive, mobileNav, primaryNav, secondaryNav } from './nav-config';

/**
 * Mobile bottom bar: four thumb-reachable destinations plus an overflow sheet
 * carrying the remaining navigation, theme and role controls.
 */
export function MobileNav({
  role,
  user,
  accountRole,
  accountEmail,
  impersonating,
  availableRoles,
}: {
  role: Role;
  user: Person;
  accountRole: Role;
  accountEmail: string;
  impersonating: boolean;
  availableRoles: Role[];
}) {
  const pathname = usePathname();
  const [sheetOpen, setSheetOpen] = useState(false);
  const items = mobileNav(role);
  const overflow = [...primaryNav(role).slice(4), ...secondaryNav];

  // Close the sheet whenever navigation happens.
  useEffect(() => setSheetOpen(false), [pathname]);

  useEffect(() => {
    if (!sheetOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSheetOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [sheetOpen]);

  const overflowActive = overflow.some((item) => isActive(item, pathname));

  return (
    <>
      {sheetOpen && (
        <div className="fixed inset-0 z-[70] md:hidden">
          <button
            type="button"
            className="absolute inset-0 animate-fade-in bg-inverse-surface/30 backdrop-blur-[2px]"
            onClick={() => setSheetOpen(false)}
            aria-label="Close menu"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="More navigation"
            className="glass-panel absolute inset-x-0 bottom-0 max-h-[90vh] animate-slide-up overflow-y-auto rounded-t-3xl p-gutter pb-28 shadow-ambient-lg"
          >
            <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-outline-variant" aria-hidden />
            <nav aria-label="More" className="flex flex-col gap-1">
              {overflow.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive(item, pathname) ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-4 py-3 text-label-md transition-colors',
                    isActive(item, pathname)
                      ? 'bg-primary-container/10 font-bold text-primary'
                      : 'text-on-surface-variant hover:bg-surface-container-high/60',
                  )}
                >
                  <Icon name={item.icon} filled={isActive(item, pathname)} />
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="mt-4 flex items-center gap-2 border-t border-outline-variant/30 pt-4">
              <div className="min-w-0 flex-1">
                <AccountMenu
                  role={role}
                  user={user}
                  accountRole={accountRole}
                  accountEmail={accountEmail}
                  impersonating={impersonating}
                  availableRoles={availableRoles}
                />
              </div>
              <ThemeToggle />
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="Primary"
        className="fixed bottom-0 left-0 right-0 z-[80] flex items-center justify-around border-t border-outline-variant/20 bg-surface/90 pb-safe pt-2 backdrop-blur-xl md:hidden"
      >
        {items.map((item) => {
          const active = isActive(item, pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex w-16 flex-col items-center gap-1',
                active ? 'font-bold text-primary' : 'text-on-surface-variant',
              )}
            >
              <span
                className={cn(
                  'flex h-8 w-12 items-center justify-center rounded-full transition-colors',
                  active && 'bg-primary-container/20',
                )}
              >
                <Icon name={item.icon} filled={active} size={22} />
              </span>
              <span className="text-[10px] leading-none">{item.shortLabel}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-expanded={sheetOpen}
          className={cn(
            'flex w-16 flex-col items-center gap-1',
            overflowActive ? 'font-bold text-primary' : 'text-on-surface-variant',
          )}
        >
          <span
            className={cn(
              'flex h-8 w-12 items-center justify-center rounded-full transition-colors',
              overflowActive && 'bg-primary-container/20',
            )}
          >
            <Icon name="more_horiz" size={22} />
          </span>
          <span className="text-[10px] leading-none">More</span>
        </button>
      </nav>
    </>
  );
}
