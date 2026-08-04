import { ok } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { search } from '@/lib/db';

/** GET /api/search?q=… — one query across people, pairings, research, archive. */
export async function GET(request: Request) {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const q = new URL(request.url).searchParams.get('q') ?? '';
  const items = search(q);
  return ok({ query: q, items, total: items.length });
}
