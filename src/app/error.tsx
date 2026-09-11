'use client';

import { useEffect } from 'react';
import { Button, LinkButton } from '@/components/ui/Button';

/**
 * Catches anything that crashes while rendering a page — a bad response from
 * the database, a bug, whatever. Without this, Next's own fallback would
 * either surface a raw stack trace (in development) or a bare, unbranded
 * "Application error" (in production) — neither of which tells someone
 * booking a mentorship session anything they can use. This says the one
 * thing that's actually true and actionable: it isn't their fault, and it's
 * being looked at.
 */
export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[app error boundary]', error);
    fetch('/api/report-error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: error.message, digest: error.digest, path: window.location.pathname }),
    }).catch(() => {
      // Reporting the crash failing too isn't something this boundary can
      // act on — the console.error above already happened either way.
    });
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <span className="text-6xl" aria-hidden>
        🩺
      </span>
      <div className="flex max-w-md flex-col gap-2">
        <h1 className="text-headline-md text-primary">We hit a snag on our end</h1>
        <p className="text-body-md text-on-surface-variant">
          Nothing you did caused this — something on our side needs attention. We&rsquo;re on it,
          and things should be back to normal shortly.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <LinkButton href="/dashboard" variant="outline">
          Back to dashboard
        </LinkButton>
      </div>
    </div>
  );
}
