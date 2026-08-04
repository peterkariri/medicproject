import type { ReactNode } from 'react';
import { hydrate } from '@/lib/data/hydrate';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Icon } from '@/components/ui/Icon';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { readAuth } from '@/lib/auth/session';
import { ROLE_HOME } from '@/lib/roles';

/**
 * Split sign-in shell: the form on the left, the product's own vocabulary on
 * the right. Anyone already signed in is sent straight to their console.
 */
/** Reads cookies and live programme data, so it is always rendered per request. */
export const dynamic = 'force-dynamic';

export default async function AuthLayout({ children }: { children: ReactNode }) {
  await hydrate();

  const auth = await readAuth();
  if (auth) redirect(ROLE_HOME[auth.role]);

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col px-gutter py-8 md:px-container-margin">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-on-primary">
              <Icon name="local_hospital" filled />
            </span>
            <span className="leading-tight">
              <span className="block text-body-lg font-bold tracking-tight text-primary">
                Global Health
              </span>
              <span className="block text-label-sm text-on-surface-variant">
                Career Intelligence
              </span>
            </span>
          </Link>
          <ThemeToggle />
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md">{children}</div>
        </div>

        <p className="text-center text-label-sm text-on-surface-variant">
          <Link href="/" className="transition-colors hover:text-primary">
            ← Back to the overview
          </Link>
        </p>
      </div>

      {/* Marketing panel */}
      <aside className="relative hidden overflow-hidden bg-primary p-12 text-on-primary lg:flex lg:flex-col lg:justify-center">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-on-primary/10 blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-secondary/20 blur-3xl"
          aria-hidden
        />

        <div className="relative max-w-md">
          <span className="mb-6 inline-flex items-center gap-2 rounded-full bg-on-primary/10 px-3 py-1.5 text-label-sm uppercase tracking-wider">
            <Icon name="lock" size={16} />
            Protected by email 2FA
          </span>
          <h2 className="text-headline-lg">
            Every mentorship, scored the same way — every week.
          </h2>
          <p className="mt-4 text-body-md opacity-80">
            Cadence, goals, engagement, recency and reliability roll into one number that decides
            who needs attention today.
          </p>

          <ul className="mt-10 flex flex-col gap-5">
            {[
              { icon: 'monitor_heart' as const, title: 'Live health scoring', body: 'Derived on every read — never stale.' },
              { icon: 'diversity_3' as const, title: 'Explainable matching', body: 'Each recommendation cites its reasoning.' },
              { icon: 'insights' as const, title: 'Programme triage', body: 'At-risk pairs surface before they lapse.' },
            ].map((item) => (
              <li key={item.title} className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-on-primary/10">
                  <Icon name={item.icon} size={20} />
                </span>
                <div>
                  <p className="text-label-md font-semibold">{item.title}</p>
                  <p className="text-label-md opacity-75">{item.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
