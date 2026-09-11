import { ok, badRequest } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { encryptJson } from '@/lib/crypto-aes';
import { randomId } from '@/lib/auth/crypto';

const MAX_EVENTS_PER_REQUEST = 20;
const MAX_FIELD_LENGTH = 4_000;

/** Coerces to a string and caps its length — never trusts a client's own idea of "short". */
function clip(value: unknown, max = MAX_FIELD_LENGTH): string | null {
  if (value == null) return null;
  const str = String(value);
  return str.length > max ? str.slice(0, max) : str;
}

export const POST = withStore(async (request: Request) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (!body || !body.events) return badRequest('Missing events');

  const rawEvents = Array.isArray(body.events) ? body.events : [body.events];
  if (rawEvents.length === 0) return badRequest('Missing events');
  if (rawEvents.length > MAX_EVENTS_PER_REQUEST) {
    return badRequest(`At most ${MAX_EVENTS_PER_REQUEST} events per request.`);
  }

  const userId = auth.auth.user.id;

  if (isSupabaseConfigured()) {
    // A coaching conversation is personal content about a real mentee or
    // mentor's career and performance. The id and timestamp are always
    // server-generated — a client-supplied id/createdAt would let one caller
    // overwrite another row or backdate an event. The sensitive text fields
    // (question/response/suggestion) are bundled into one encrypted blob
    // rather than stored as plain columns; if no encryption key is
    // configured, this drops those fields instead of writing them in the
    // clear — the same "degrade, don't leak" choice the mailer makes when
    // SMTP isn't configured.
    const rows = rawEvents.map((e: Record<string, unknown>) => {
      const sensitive = { question: clip(e.question), response: clip(e.response), suggestion: clip(e.suggestion) };
      const enc = encryptJson(sensitive);

      return {
        id: randomId('coach-evt'),
        userId,
        type: clip(e.type, 100),
        path: clip(e.path, 300),
        question: null,
        response: null,
        suggestion: null,
        metadata: enc
          ? { iv: enc.iv, data: enc.data }
          : { note: 'encryption not configured — question/response/suggestion were not persisted' },
        createdAt: new Date().toISOString(),
      };
    });

    const { error } = await supabase!.from('copilot_interactions').insert(rows);
    if (error) {
      return badRequest(`DB error: ${error.message}`);
    }
    return ok({ inserted: rows.length });
  }

  // No DB configured: accept events and return count (they remain only client-side)
  console.log('Received copilot events (no DB):', rawEvents.length);
  return ok({ received: rawEvents.length });
});
