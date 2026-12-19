'use client';

import { useState, type ReactNode } from 'react';
import type { Notification, Person, Role } from '@/lib/types';
import { AICoach } from './AICoach';
import { AppTopBar } from './AppTopBar';
import type { CohortSwitch } from './CohortSwitcher';
import { MobileNav } from './MobileNav';
import { SessionIdleGuard } from './SessionIdleGuard';
import { Sidebar } from './Sidebar';

/**
 * Application frame: fixed sidebar on desktop, bottom bar on mobile, a shared
 * utility top bar, and the persistent AI Coach. Owns the coach's open state so
 * the sidebar CTA and the floating button drive the same drawer.
 */
export function AppChrome({
  role,
  user,
  accountRole,
  accountEmail,
  impersonating,
  availableRoles,
  notifications,
  unread,
  nudge,
  cohortSwitch,
  children,
}: {
  role: Role;
  user: Person;
  accountRole: Role;
  accountEmail: string;
  impersonating: boolean;
  availableRoles: Role[];
  notifications: Notification[];
  unread: number;
  nudge: string;
  cohortSwitch?: CohortSwitch;
  children: ReactNode;
}) {
  const [coachKey, setCoachKey] = useState(0);
  const [coachOpen, setCoachOpen] = useState(false);

  return (
    <div className="min-h-screen">
      <SessionIdleGuard />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-on-primary"
      >
        Skip to main content
      </a>

      <Sidebar
        role={role}
        user={user}
        accountRole={accountRole}
        accountEmail={accountEmail}
        impersonating={impersonating}
        availableRoles={availableRoles}
        onOpenCoach={() => {
          setCoachOpen(true);
          setCoachKey((k) => k + 1);
        }}
      />

      <div className="md:pl-[280px]">
        <AppTopBar
          role={role}
          user={user}
          notifications={notifications}
          unread={unread}
          cohortSwitch={cohortSwitch}
        />
        <main
          id="main-content"
          className="mx-auto w-full max-w-content px-gutter py-gutter pb-32 md:px-container-margin md:py-container-margin md:pb-container-margin"
        >
          {children}
        </main>
      </div>

      <MobileNav
        role={role}
        user={user}
        accountRole={accountRole}
        accountEmail={accountEmail}
        impersonating={impersonating}
        availableRoles={availableRoles}
      />
      <AICoach key={coachKey} nudge={nudge} defaultOpen={coachOpen} />
    </div>
  );
}
