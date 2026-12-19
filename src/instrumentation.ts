import type { Instrumentation } from 'next';

/** Runs once when the server starts. */
export async function register() {
  // Load the admin's calendar and form links before the first page is served.
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { loadSiteSettings } = await import('./lib/site-settings');
    await loadSiteSettings();
  }
}

/**
 * Next's single hook for every uncaught error on the server — a route
 * handler throwing, a Server Component failing to render, a Server Action
 * blowing up. One place to wire in `reportError` rather than a try/catch in
 * every API route.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const { reportError } = await import('./lib/error-reporting');
  reportError(err, {
    path: request.path,
    method: request.method,
    routeType: context.routeType,
  });
};
