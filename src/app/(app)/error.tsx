'use client';

import { ErrorScreen } from '@/components/ui/ErrorScreen';

/**
 * A crash inside the signed-in app. Rendered within the app's layout, so the
 * sidebar and header stay usable: one broken screen no longer takes the
 * whole app down with it. (A crash in the layout itself still falls through
 * to the root boundary.)
 */
export default function AppErrorBoundary({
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
      boundary="signed-in error boundary"
      // /dashboard sends every role on to its own home.
      home={{ href: '/dashboard', label: 'Go to your dashboard' }}
      className="min-h-[60vh]"
    />
  );
}
