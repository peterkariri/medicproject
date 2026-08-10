import type { ReactNode } from 'react';
import { hydrate } from '@/lib/data/hydrate';
import { AppChrome } from '@/components/layout/AppChrome';
import { ImpersonationBanner } from '@/components/layout/ImpersonationBanner';
import { nudgeFor } from '@/lib/ai-coach';
import { getNotifications } from '@/lib/db';
import { getSession } from '@/lib/session';

/** Every authenticated screen renders inside the application frame. */
/** Reads cookies and live programme data, so it is always rendered per request. */
export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: ReactNode }) {
  await hydrate();

  const { role, user, account, impersonating } = await getSession();
  const notifications = getNotifications(role);

  return (
    <AppChrome
      role={role}
      user={user}
      accountRole={account.role}
      accountEmail={account.email}
      impersonating={impersonating}
      notifications={notifications}
      unread={notifications.filter((n) => !n.read).length}
      nudge={nudgeFor(user, role)}
    >
      {impersonating && <ImpersonationBanner role={role} />}
      {children}
    </AppChrome>
  );
}
