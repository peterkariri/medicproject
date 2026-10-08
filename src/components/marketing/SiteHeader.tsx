'use client';

import Link from 'next/link';
import { useState } from 'react';
import { LinkButton } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { BrandMark } from './BrandMark';
import { CustomCursor } from './CustomCursor';
import { ThemeSwitch } from './ThemeSwitch';

const LINKS = [
  { label: 'Home', href: '/' },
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
export function SiteHeader({ signedIn, home }: { signedIn: boolean; home: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <CustomCursor />
      <header className="sticky top-0 z-50">
      <div className="hidden bg-primary text-on-primary md:block">
        <div className="mx-auto flex max-w-content items-center justify-between gap-6 px-container-margin py-2 text-label-sm">
          <p>Career intelligence for clinicians, programmes and teaching institutions</p>
          <div className="flex items-center gap-4">
            <a className="hover:underline" href="mailto:hello@ghmp.health">
              hello@ghmp.health
            </a>
            <span aria-hidden className="h-1 w-1 rounded-full bg-on-primary/50" />
            <span>Nairobi · Boston · Geneva</span>
          </div>
        </div>
      </div>

      <div className="border-b border-outline-variant/30 bg-surface/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-content items-center gap-4 px-gutter py-3 md:px-container-margin">
          <Link href="/" className="flex shrink-0 items-center gap-3">
            <BrandMark />
            {/* The full wordmark needs room; small screens get the short form. */}
            <span className="hidden leading-tight sm:block">
              <span className="block whitespace-nowrap text-body-lg font-bold tracking-tight text-primary">
                Global Health
              </span>
              <span className="block whitespace-nowrap text-label-sm text-on-surface-variant">
                Career Intelligence
              </span>
            </span>
            <span className="text-body-lg font-bold tracking-tight text-primary sm:hidden">
              GHMP
            </span>
          </Link>

          {/* The pill nav is the anchor of the composition — centred on wide
              screens, and the reason the bar reads as a control rather than
              a rule across the page. */}
          <nav
            className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 rounded-full border border-outline-variant/40 bg-surface-container-low/80 p-1 lg:flex"
            aria-label="Sections"
          >
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-full px-4 py-2 text-label-md text-on-surface-variant transition-all duration-200 ease-out hover:-translate-y-0.5 hover:scale-[1.04] hover:bg-surface hover:text-primary hover:shadow-sm active:translate-y-0 active:scale-100"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <ThemeSwitch />
            {signedIn ? (
              <LinkButton href={home} size="sm" className="rounded-full px-5">
                Open dashboard
                <span aria-hidden>→</span>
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
                <LinkButton href="/contact" size="sm" className="rounded-full px-5">
                  Get started
                </LinkButton>
              </>
            )}
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-label="Toggle navigation"
              className="inline-flex h-10 w-10 flex-col items-center justify-center gap-1.5 rounded-full text-on-surface-variant transition-colors hover:bg-surface-container-high lg:hidden"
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
            'grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:hidden',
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
                    className="block rounded-lg px-3 py-3 text-label-md text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-primary"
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
