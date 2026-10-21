import { badRequest, readJson } from '@/lib/api';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { isPublicPath } from '@/lib/site';
import { recordEvent } from '@/lib/site-events';

/**
 * POST /api/events — the anonymous page counter (see PageViewBeacon).
 *
 * Accepts one thing: the path of a public page that was read. Anything else
 * — another kind, a signed-in page, a made-up path — is refused, so the
 * counts can't be stuffed with arbitrary labels. Nothing about the visitor
 * is stored.
 */
export async function POST(request: Request) {
  const limited = rateLimit(request, LIMITS.events, 'events');
  if (limited) return limited;

  const body = await readJson<{ path?: unknown }>(request);
  const path = typeof body?.path === 'string' ? body.path : '';
  if (path.length > 160 || !/^\/[a-z0-9/-]*$/.test(path) || !isPublicPath(path)) {
    return badRequest('Not a public page.');
  }

  await recordEvent('page_view', path);
  return new Response(null, { status: 204 });
}
