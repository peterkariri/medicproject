import { notFound, ok, readJson, type RouteContext } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { recordIntervention } from '@/lib/db';

/**
 * Records a coordinator intervention. This is a real state change: it resets
 * the pair's inactivity clock, schedules an extra session and clears any
 * communication flag, so the health score responds immediately.
 */
export async function POST(request: Request, ctx: RouteContext<{ id: string }>) {
  const auth = await guard('programme.intervene');
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const body = await readJson<{ note?: string }>(request);
  const result = await recordIntervention(id, body?.note?.trim() || 'Re-engagement session scheduled');
  return result ? ok(result) : notFound('Mentorship not found');
}
