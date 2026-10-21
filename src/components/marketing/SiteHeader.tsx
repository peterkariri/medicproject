'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LinkButton } from '@/components/ui/Button';
import { SIGNED_IN_HINT_COOKIE } from '@/lib/auth/constants';
import { cn } from '@/lib/cn';
import { BrandMark } from './BrandMark';
import { ThemeSwitch } from './ThemeSwitch';
import { SITE, cohortStage } from '@/lib/site';

const LINKS = [
  { label: 'About', href: '/about' },
  { label: 'Team', href: '/team' },
  { label: 'Programmes', href: '/programs' },
  { label: 'Partnerships', href: '/partnerships' },
  { label: 'Blog', href: '/blog' },
  { label: 'FAQ', href: '/faq' },
  { label: 'Contact', href: '/contact' },
];

/**
 * Public marketing header: utility strip, brand, sections, and the account CTAs.
 *
 * Deliberately free of the Material Symbols icon font that the signed-in app
 * uses. On the marketing surface the only glyphs are typographic — the menu
 * control is drawn with three CSS bars rather than a font glyph, so the header
 * paints correctly before the icon font has loaded.
 */
export function SiteHeader() {
  const [open, setOpen] = useState(false);
  // Read in the browser, after hydration, so the public pages can be cached
  // and served identically to everyone. Signed-in members see "Sign in" for
  // a frame before it becomes "Open dashboard"; /dashboard sends every role
  // on to its own home. (See SIGNED_IN_HINT_COOKIE for why a hint is safe.)
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    setSignedIn(document.cookie.split('; ').some((c) => c.startsWith(`${SIGNED_IN_HINT_COOKIE}=`)));
  }, []);
  const home = '/dashboard';
  const stage = cohortStage();
  // The nav says where you are, so page heroes can lead with their headline
  // instead of a label repeating the page's name.
  const pathname = usePathname();
  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <header className="sticky top-0 z-50">
      {/* Where the cohort year is, on every public page — the one thing a
          visitor most needs to know before deciding whether to apply now. */}
      <div className="hidden bg-[rgb(var(--brand-night))] text-white md:block">
        <div className="mx-auto flex max-w-content items-center justify-between gap-6 px-container-margin py-2 text-label-sm">
          {/* Computed from today's date on the server (when the cached page
              was built, at most an hour ago) and again in the browser. On the
              day the stage changes the two can briefly disagree; keep the
              server's text rather than re-rendering the page over it. */}
          <p>
            <span suppressHydrationWarning className="font-semibold text-[rgb(var(--brand-blue))]">
              {stage.headline}.
            </span>{' '}
            <span suppressHydrationWarning className="text-white/75">
              {stage.detail}
            </span>
          </p>
          <a className="shrink-0 text-white/75 hover:text-white hover:underline" href={`mailto:${SITE.contactEmail}`}>
            {SITE.contactEmail}
          </a>
        </div>
      </div>

      <div className="border-b border-outline-variant/30 bg-surface/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-content items-center gap-4 px-gutter py-3 md:px-container-margin">
          <Link href="/" className="flex shrink-0 items-center gap-3">
            <BrandMark />
            {/* The full wordmark needs room; small screens get the short form. */}
            <span className="hidden whitespace-nowrap font-display text-body-lg font-bold tracking-tight text-primary sm:block">
              Global Health Mentorships
            </span>
            {/* Below 360px the mark alone, so the bar still fits the theme
                switch, "How to apply" and the menu on one line. */}
            <span className="font-display text-body-lg font-bold tracking-tight text-primary max-[359px]:hidden sm:hidden">
              GHMe
            </span>
          </Link>

          {/* In the flow rather than absolutely centred: centring ignored the
              wordmark's width, so "Global Health Mentorships" ran into the
              first link. Shown from xl, where seven links and the full name
              fit; below that the menu button carries them. */}
          <nav className="mx-auto hidden items-center gap-1 xl:flex" aria-label="Sections">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isCurrent(link.href) ? 'page' : undefined}
                className={cn(
                  'rounded-full px-4 py-2 text-label-md transition-colors hover:text-primary',
                  isCurrent(link.href)
                    ? 'bg-surface-container-high font-semibold text-primary'
                    : 'text-on-surface-variant hover:bg-surface',
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <ThemeSwitch />
            {signedIn ? (
              <LinkButton href={home} size="sm" className="whitespace-nowrap rounded-full px-4 sm:px-5">
                Open dashboard
              </LinkButton>
            ) : (
              <>
                <LinkButton
                  href="/login"
                  variant="outline"
                  size="sm"
                  className="hidden rounded-full px-5 sm:inline-flex"
                >
                  Sign in
                </LinkButton>
                <LinkButton href="/contact" variant="accent" size="sm" className="whitespace-nowrap rounded-full px-4 sm:px-5">
                  How to apply
                </LinkButton>
              </>
            )}
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-label="Toggle navigation"
              className="inline-flex h-10 w-10 flex-col items-center justify-center gap-1.5 rounded-full text-on-surface-variant transition-colors hover:bg-surface-container-high xl:hidden"
            >
              {/* Three bars that fold into a cross — no icon font involved. */}
              <span
                aria-hidden
                className={cn(
                  'block h-0.5 w-5 rounded-full bg-current transition-transform duration-200',
                  open && 'translate-y-2 rotate-45',
                )}
              />
              <span
                aria-hidden
                className={cn(
                  'block h-0.5 w-5 rounded-full bg-current transition-opacity duration-200',
                  open && 'opacity-0',
                )}
              />
              <span
                aria-hidden
                className={cn(
                  'block h-0.5 w-5 rounded-full bg-current transition-transform duration-200',
                  open && '-translate-y-2 -rotate-45',
                )}
              />
            </button>
          </div>
        </div>

        <nav
          className={cn(
            'grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] xl:hidden',
            open ? 'grid-rows-[1fr] border-t border-outline-variant/30' : 'grid-rows-[0fr]',
          )}
          aria-label="Sections"
        >
          <div className="overflow-hidden">
            <ul
              className={cn(
                'mx-auto flex max-w-content flex-col px-gutter py-2 transition-opacity duration-200',
                open ? 'opacity-100 delay-100' : 'opacity-0',
              )}
            >
              {LINKS.map((link, index) => (
                <li
                  key={link.href}
                  className={cn(
                    'transition-all duration-300 ease-out',
                    open ? 'translate-x-0 opacity-100' : '-translate-x-3 opacity-0',
                  )}
                  style={open ? { transitionDelay: `${index * 40}ms` } : undefined}
                >
                  <Link
                    href={link.href}
                    onClick={() => setOpen(false)}
                    aria-current={isCurrent(link.href) ? 'page' : undefined}
                    className={cn(
                      'block rounded-lg px-3 py-3 text-label-md transition-colors hover:bg-surface-container-high hover:text-primary',
                      isCurrent(link.href) ? 'font-semibold text-primary' : 'text-on-surface-variant',
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              {!signedIn && (
                <li
                  className={cn(
                    'transition-all duration-300 ease-out',
                    open ? 'translate-x-0 opacity-100' : '-translate-x-3 opacity-0',
                  )}
                  style={open ? { transitionDelay: `${LINKS.length * 40}ms` } : undefined}
                >
                  <Link
                    href="/login"
                    className="block rounded-lg px-3 py-3 text-label-md font-semibold text-primary"
                  >
                    Sign in
                  </Link>
                </li>
              )}
            </ul>
          </div>
        </nav>
      </div>
    </header>
    </>
  );
}
