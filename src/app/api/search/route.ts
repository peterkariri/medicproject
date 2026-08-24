import { ok } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { scopeOf, search } from '@/lib/db';
import { withStore } from '@/lib/api-scope';

/** GET /api/search?q=… — one query across people, pairings, research, archive. */
export const GET = withStore(async (request: Request) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const q = new URL(request.url).searchParams.get('q') ?? '';
  const items = search(q, scopeOf({ role: auth.auth.role, programmeId: auth.auth.user.programmeId }));
  return ok({ query: q, items, total: items.length });
});
