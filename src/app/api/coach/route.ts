import { ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { briefingFor, nudgeFor } from '@/lib/ai-coach';
import { answerCopilot } from '@/lib/llm-coach';
import { withStore } from '@/lib/api-scope';

/** GET — the opening briefing plus the contextual nudge for the floating widget. */
export const GET = withStore(async () => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { user, role } = auth.auth;
  return ok({ briefing: briefingFor(user, role), nudge: nudgeFor(user, role) });
});

/** POST — `{ question }` returns a grounded answer derived from live state. */
export const POST = withStore(async (request: Request) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const body = await readJson<{ question?: string, path?: string }>(request);
  const reply = await answerCopilot(body?.question ?? '', auth.auth.user, auth.auth.role, body?.path);
  return ok(reply);
});
