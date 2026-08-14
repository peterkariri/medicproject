import { ok, badRequest } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { encryptJson } from '@/lib/crypto-aes';

export const POST = withStore(async (request: Request) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (!body || !body.events) return badRequest('Missing events');

  const events = Array.isArray(body.events) ? body.events : [body.events];

  // Attach the authenticated user's id to events server-side for integrity.
  const userId = auth.auth.user.id;

  if (isSupabaseConfigured()) {
    // write to `copilot_interactions` table; if table missing this will error.
    const rows = events.map((e: any) => {
      const enc = encryptJson(e.metadata ?? {});
      return {
        id: e.id,
        "userId": userId,
        type: e.type,
        path: e.path,
        question: e.question,
        response: e.response,
        suggestion: e.suggestion,
        metadata: enc ? { iv: enc.iv, data: enc.data } : (e.metadata ?? {}),
        "createdAt": e.createdAt,
      };
    });

    const { data, error } = await supabase!.from('copilot_interactions').insert(rows);
    if (error) {
      return badRequest(`DB error: ${error.message}`);
    }
    return ok({ inserted: data.length });
  }

  // No DB configured: accept events and return count (they remain only client-side)
  console.log('Received copilot events (no DB):', events.length);
  return ok({ received: events.length });
});
