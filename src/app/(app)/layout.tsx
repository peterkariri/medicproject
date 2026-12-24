import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { hydrate } from '@/lib/data/hydrate';
import { AppChrome } from '@/components/layout/AppChrome';
import { ImpersonationBanner } from '@/components/layout/ImpersonationBanner';
import { nudgeFor } from '@/lib/ai-coach';
import { getNotifications, roleHasPeople } from '@/lib/db';
import { getSession } from '@/lib/session';
import { ALL_COHORTS, activeCohort, cohortView } from '@/lib/cohorts';
import { store } from '@/lib/data/store';
import { ROLES } from '@/lib/types';

/** Behind a session or a one-time link: nothing here belongs in a search index. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Every authenticated screen renders inside the application frame. */
/** Reads cookies and live programme data, so it is always rendered per request. */
export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: ReactNode }) {
  await hydrate();

  const { role, user, account, impersonating } = await getSession();
  const notifications = getNotifications(role);
  // Admin's "view as" preview only makes sense for a role someone actually
  // holds — previewing an empty role has no identity to resolve, and used to
  // crash the next page load instead of just... not being an option.
  const availableRoles = ROLES.filter(roleHasPeople);

  // Admins and coordinators can look at any year; everyone else sees the current one.
  const cohortSwitch =
    (account.role === 'admin' || role === 'coordinator') && store.cohorts.length > 0
      ? {
          labels: [...store.cohorts].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((c) => c.label),
          current: activeCohort()?.label ?? null,
          value: cohortView() ?? ALL_COHORTS,
          hasUntagged: store.people.some(
            (p) => (p.role === 'mentor' || p.role === 'mentee') && !(p.cohorts ?? []).length,
          ),
        }
      : undefined;

  return (
    <AppChrome
      cohortSwitch={cohortSwitch}
      role={role}
      user={user}
      accountRole={account.role}
      accountEmail={account.email}
      impersonating={impersonating}
      availableRoles={availableRoles}
      notifications={notifications}
      unread={notifications.filter((n) => !n.read).length}
      nudge={nudgeFor(user, role)}
    >
      {impersonating && <ImpersonationBanner role={role} name={user.name} />}
      {children}
    </AppChrome>
  );
}
