'use client';

import { useEffect } from 'react';

/**
 * The last-resort boundary: only fires if the root layout itself crashes, so
 * it has to render its own `<html>`/`<body>` rather than relying on anything
 * above it. Same rule as the regular error boundary — no stack trace, no
 * status code, just a plain "not your fault, we're on it."
 */
export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[app global error boundary]', error);
    // The root layout crashed, so this is the worst failure mode the app
    // has — worth reporting even though the router it would normally rely
    // on may not be in a usable state, same reasoning as the plain <a> below.
    fetch('/api/report-error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: error.message, digest: error.digest, path: window.location.pathname }),
    }).catch(() => {});
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1.5rem',
          padding: '1.5rem',
          textAlign: 'center',
          fontFamily: 'system-ui, sans-serif',
          background: '#101218',
          color: '#f4f4f6',
        }}
      >
        <span style={{ fontSize: '3.75rem' }} aria-hidden>
          🩺
        </span>
        <div style={{ maxWidth: '28rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>We hit a snag on our end</h1>
          <p style={{ color: '#a8adba' }}>
            Nothing you did caused this — something on our side needs attention. We&rsquo;re on it,
            and things should be back to normal shortly.
          </p>
        </div>
        {/* A plain anchor, not next/link: this boundary only fires when the root
            layout itself has crashed, so the router it depends on may not be in
            a usable state — a real navigation is the one thing guaranteed to work. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/"
          style={{
            padding: '0.625rem 1.5rem',
            borderRadius: '9999px',
            background: '#e3455a',
            color: '#101218',
            fontWeight: 600,
            textDecoration: 'none',
          }}
        >
          Back to overview
        </a>
      </body>
    </html>
  );
}
