'use client';

import { useEffect } from 'react';
import { reportClientError } from '@/lib/report-client-error';
import { SITE } from '@/lib/site';

/**
 * The last-resort boundary: only fires if the root layout itself crashes, so
 * it renders its own `<html>`/`<body>` and can't rely on the stylesheet, the
 * fonts or the theme. Hence inline styles, in the brand's Night and coral,
 * with the same words and reference as every other error screen.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportClientError(error, 'global error boundary');
  }, [error]);

  const button = {
    padding: '0.625rem 1.5rem',
    borderRadius: '9999px',
    fontWeight: 600,
    fontSize: '1rem',
    textDecoration: 'none',
    cursor: 'pointer',
  } as const;

  return (
    <html lang="en">
      <body
        style={{
          minHeight: '100vh',
          margin: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1.5rem',
          padding: '1.5rem',
          textAlign: 'center',
          fontFamily: 'system-ui, sans-serif',
          background: '#1B1A33',
          color: '#F3F7F7',
        }}
      >
        <title>{`Something went wrong — ${SITE.name}`}</title>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/globe-mark.svg" alt="" width={64} height={64} style={{ opacity: 0.85 }} />
        <div style={{ maxWidth: '28rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, margin: 0 }}>This page didn&apos;t load</h1>
          <p style={{ color: 'rgba(243, 247, 247, 0.75)', margin: 0, lineHeight: 1.5 }}>
            Something failed on our side while loading it, not anything you did. Try again — if it
            keeps happening, email{' '}
            <a href={`mailto:${SITE.contactEmail}`} style={{ color: '#4EADB7', fontWeight: 600 }}>
              {SITE.contactEmail}
            </a>
            {error.digest ? ' and include the reference below.' : '.'}
          </p>
          {error.digest && (
            <p style={{ color: 'rgba(243, 247, 247, 0.75)', margin: 0, fontSize: '0.875rem' }}>
              Reference <span style={{ fontFamily: 'ui-monospace, monospace', color: '#F3F7F7' }}>{error.digest}</span>
            </p>
          )}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.75rem' }}>
          <button type="button" onClick={reset} style={{ ...button, border: 0, background: '#F0645C', color: '#1B1A33' }}>
            Try again
          </button>
          {/* A plain anchor, not next/link: the router this boundary would
              rely on may itself be what crashed. A full navigation always works. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" style={{ ...button, border: '1px solid rgba(243, 247, 247, 0.4)', color: '#F3F7F7' }}>
            Go to the homepage
          </a>
        </div>
      </body>
    </html>
  );
}
