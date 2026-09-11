import type { Instrumentation } from 'next';

/** Required by Next's instrumentation contract even when there's nothing to set up on boot. */
export async function register() {}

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
