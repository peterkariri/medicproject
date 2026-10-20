import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { LinkButton } from '@/components/ui/Button';
import { readAuth } from '@/lib/auth/session';
import { ROLE_HOME } from '@/lib/roles';

export const metadata = { title: 'Page not found' };

/**
 * The 404, with the site's header and footer around it: someone who followed
 * a dead link still has the whole site one click away, not just two buttons.
 * (Inside the signed-in app, (app)/not-found.tsx keeps the sidebar instead.)
 *
 * The globe keeps turning — slowly, and not at all for anyone who has asked
 * their system for reduced motion, since a perpetual rotation is exactly what
 * that setting exists for.
 */
export default async function NotFound() {
  const auth = await readAuth();

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <SiteHeader signedIn={Boolean(auth)} home={auth ? ROLE_HOME[auth.role] : '/login'} />

      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-24 text-center">
        <span className="animate-[spin_6s_linear_infinite] text-6xl motion-reduce:animate-none" aria-hidden>
          🌍
        </span>

        <div className="flex max-w-md flex-col gap-2">
          <p className="text-label-lg font-bold text-secondary">404</p>
          <h1 className="text-headline-md">This page could not be found</h1>
          <p className="text-body-md text-on-surface-variant">
            The link may be out of date, or the page may have moved. Everything else on the site
            is where it was.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <LinkButton href="/">Go to the homepage</LinkButton>
          <LinkButton href="/programs" variant="outline">
            How the programme works
          </LinkButton>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
