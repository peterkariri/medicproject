import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { hydrate } from '@/lib/data/hydrate';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthPanel } from '@/components/auth/AuthPanel';
import { BrandMark } from '@/components/marketing/BrandMark';
import { ThemeSwitch } from '@/components/marketing/ThemeSwitch';
import { readAuth } from '@/lib/auth/session';
import { ROLE_HOME } from '@/lib/roles';

/** Behind a session or a one-time link: nothing here belongs in a search index. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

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
            <BrandMark />
            <span className="leading-tight">
              <span className="block text-body-lg font-bold tracking-tight text-primary">
                Global Health
              </span>
              <span className="block text-label-sm text-on-surface-variant">
                Mentorships
              </span>
            </span>
          </Link>
          <ThemeSwitch />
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

      <AuthPanel />
    </div>
  );
}
