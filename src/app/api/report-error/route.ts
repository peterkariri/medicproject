import { ok, badRequest } from '@/lib/api';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { reportError } from '@/lib/error-reporting';

const MAX_LEN = 2_000;
const clip = (v: unknown, max = MAX_LEN) => (v == null ? undefined : String(v).slice(0, max));

/**
 * POST /api/report-error — the client-side half of error visibility.
 *
 * `instrumentation.ts`'s `onRequestError` already covers everything that
 * fails on the server (a route handler throwing, a Server Component render
 * failing). It cannot see a bug in already-hydrated client JS, which is what
 * `src/app/error.tsx`'s boundary catches — this route is what lets that
 * boundary report the same way. Deliberately unauthenticated (a crash can
 * happen to a signed-out visitor on a marketing page) and deliberately
 * narrow: no arbitrary payload, just the handful of fields an error boundary
 * actually has.
 */
export async function POST(request: Request) {
  const limited = rateLimit(request, LIMITS.clientError, 'report-error');
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  if (!body) return badRequest('Invalid payload.');

  reportError(new Error(clip(body.message, 500) ?? 'Unknown client error'), {
    path: clip(body.path, 300),
    method: 'client',
    routeType: 'client-render',
    digest: clip(body.digest, 100),
  });

  return ok({ received: true });
}
