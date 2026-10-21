'use client';

import { useEffect } from 'react';
import { BrandMark } from '@/components/marketing/BrandMark';
import { Button, LinkButton } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { reportClientError } from '@/lib/report-client-error';
import { SITE } from '@/lib/site';

/**
 * What an error boundary shows: what happened, what to do now, and what to
 * quote if it keeps happening.
 *
 * The reference is the error's digest — the same id the server logged the
 * failure under — so an email quoting it leads straight to the log line
 * instead of a description of what the screen looked like.
 */
export function ErrorScreen({
  error,
  reset,
  boundary,
  home,
  className,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  boundary: string;
  home: { href: string; label: string };
  className?: string;
}) {
  useEffect(() => {
    reportClientError(error, boundary);
  }, [error, boundary]);

  return (
    <div className={cn('flex flex-col items-center justify-center gap-6 px-6 py-16 text-center', className)}>
      <BrandMark className="h-16 w-16 opacity-80" />
      <div className="flex max-w-md flex-col gap-3">
        <h1 className="text-headline-md">This page didn&apos;t load</h1>
        <p className="text-body-md text-on-surface-variant">
          Something failed on our side while loading it, not anything you did. Try again — if it
          keeps happening, email{' '}
          <a className="font-semibold text-secondary underline underline-offset-2" href={`mailto:${SITE.contactEmail}`}>
            {SITE.contactEmail}
          </a>
          {error.digest ? ' and include the reference below.' : '.'}
        </p>
        {error.digest && (
          <p className="text-label-md text-on-surface-variant">
            Reference <span className="select-all font-mono text-on-surface">{error.digest}</span>
          </p>
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <LinkButton href={home.href} variant="outline">
          {home.label}
        </LinkButton>
      </div>
    </div>
  );
}
