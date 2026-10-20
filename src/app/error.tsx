'use client';

import { ErrorScreen } from '@/components/ui/ErrorScreen';

/**
 * Catches a crash on the public pages and the sign-in screens. The signed-in
 * app has its own boundary, (app)/error.tsx, which keeps the sidebar on
 * screen — so this one sends people to the homepage, not to a dashboard a
 * visitor doesn't have.
 */
export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorScreen
      error={error}
      reset={reset}
      boundary="app error boundary"
      home={{ href: '/', label: 'Go to the homepage' }}
      className="min-h-screen"
    />
  );
}
