/**
 * Sends a crash caught by an error boundary to /api/report-error, so a client
 * render failure lands in the same logs (and webhook) as a server one.
 *
 * Fire-and-forget: if reporting fails too, the boundary has nothing better to
 * do about it, and the console.error has already happened either way.
 */
export function reportClientError(error: Error & { digest?: string }, boundary: string) {
  console.error(`[${boundary}]`, error);
  fetch('/api/report-error', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: error.message, digest: error.digest, path: window.location.pathname }),
  }).catch(() => {});
}
