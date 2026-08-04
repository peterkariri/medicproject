import { ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { answer, briefingFor, nudgeFor } from '@/lib/ai-coach';

/** GET — the opening briefing plus the contextual nudge for the floating widget. */
export async function GET() {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  return ok({ briefing: briefingFor(auth.auth.role), nudge: nudgeFor(auth.auth.role) });
}

/** POST — `{ question }` returns a grounded answer derived from live state. */
export async function POST(request: Request) {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const body = await readJson<{ question?: string }>(request);
  return ok(answer(body?.question ?? '', auth.auth.role));
}
