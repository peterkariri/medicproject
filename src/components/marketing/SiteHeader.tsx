'use client';

import Link from 'next/link';
import { useState } from 'react';
import { LinkButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { cn } from '@/lib/cn';

const LINKS = [
  { label: 'Platform', href: '#platform' },
  { label: 'Outcomes', href: '#outcomes' },
  { label: 'Consoles', href: '#consoles' },
];

/** Public marketing header: utility strip, brand, sections, and the account CTAs. */
export function SiteHeader({ signedIn, home }: { signedIn: boolean; home: string }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50">
      <div className="hidden bg-primary text-on-primary md:block">
        <div className="mx-auto flex max-w-content items-center justify-between gap-6 px-container-margin py-2 text-label-sm">
          <p className="flex items-center gap-2">
            <Icon name="local_hospital" size={16} filled />
            Career intelligence for clinicians, programmes and teaching institutions
          </p>
          <div className="flex items-center gap-5">
            <a className="flex items-center gap-1.5 hover:underline" href="mailto:hello@ghmp.health">
              <Icon name="send" size={14} />
              hello@ghmp.health
            </a>
            <span className="flex items-center gap-1.5">
              <Icon name="public" size={14} />
              Nairobi · Boston · Geneva
            </span>
          </div>
        </div>
      </div>

      <div className="border-b border-outline-variant/30 bg-surface/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-content items-center gap-4 px-gutter py-3 md:px-container-margin">
          <Link href="/" className="flex shrink-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary">
              <Icon name="local_hospital" filled />
            </span>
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

          <nav className="ml-auto hidden items-center gap-1 lg:flex" aria-label="Sections">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-lg px-3 py-2 text-label-md text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-primary"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2 lg:ml-0">
            <ThemeToggle />
            {signedIn ? (
              <LinkButton href={home} size="sm">
                Open dashboard
                <Icon name="arrow_forward" size={16} />
              </LinkButton>
            ) : (
              <>
                <LinkButton href="/login" variant="outline" size="sm" className="hidden sm:inline-flex">
                  Sign in
                </LinkButton>
                <LinkButton href="/signup" size="sm">
                  Get started
                </LinkButton>
              </>
            )}
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-label="Toggle navigation"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-high lg:hidden"
            >
              <Icon name={open ? 'close' : 'menu'} />
            </button>
          </div>
        </div>

        <nav
          className={cn(
            'overflow-hidden border-t border-outline-variant/30 lg:hidden',
            open ? 'block' : 'hidden',
          )}
          aria-label="Sections"
        >
          <ul className="mx-auto flex max-w-content flex-col px-gutter py-2">
            {LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-lg px-3 py-3 text-label-md text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-primary"
                >
                  {link.label}
                </a>
              </li>
            ))}
            {!signedIn && (
              <li>
                <Link
                  href="/login"
                  className="block rounded-lg px-3 py-3 text-label-md font-semibold text-primary"
                >
                  Sign in
                </Link>
              </li>
            )}
          </ul>
        </nav>
      </div>
    </header>
  );
}
