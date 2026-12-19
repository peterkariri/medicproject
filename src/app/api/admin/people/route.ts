import { badRequest, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { mailerConfigured } from '@/lib/auth/mailer';
import { getPerson } from '@/lib/db';
import { sendInviteNow } from '@/lib/letters';
import { BlockColumnMissingError, deletePerson, peopleRows, setBlocked } from '@/lib/people-admin';
import { publicOrigin } from '@/lib/public-origin';

const SETS = ['people', 'institutions', 'mentorships', 'meetings', 'cohorts'] as const;
const ACTIONS = ['invite', 'block', 'unblock', 'delete'] as const;
type Action = (typeof ACTIONS)[number];

/** Invites go out a few at a time so one request stays short; the page sends the rest in further calls. */
const MAX_IDS: Record<Action, number> = { invite: 15, block: 200, unblock: 200, delete: 100 };
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** GET /api/admin/people — everyone, every year and programme, with their account state. */
export const GET = withStore(async () => {
  const auth = await guard('platform.admin', [...SETS]);
  if (!auth.ok) return auth.response;
  return ok({ people: await peopleRows() });
});

/**
 * POST /api/admin/people — { action: 'invite' | 'block' | 'unblock' | 'delete', ids }
 * Answers with what happened to each person.
 */
export const POST = withStore(async (request: Request) => {
  const auth = await guard('platform.admin', [...SETS]);
  if (!auth.ok) return auth.response;

  const body = await readJson<{ action?: string; ids?: unknown }>(request);
  const action = ACTIONS.find((a) => a === body?.action);
  const ids = Array.isArray(body?.ids) ? [...new Set(body.ids.filter((i): i is string => typeof i === 'string'))] : [];
  if (!action || ids.length === 0) return badRequest('Send an action (invite, block, unblock or delete) and the people it is for.');
  if (ids.length > MAX_IDS[action]) return badRequest(`At most ${MAX_IDS[action]} people at a time for ${action}.`);

  const self = auth.auth.account.personId;
  if (action !== 'invite' && ids.includes(self)) return badRequest('You cannot block or delete your own account.');
  if (action === 'invite' && !mailerConfigured()) {
    return badRequest('Email is not set up on this server, so nothing was sent. Add RESEND_API_KEY and MAIL_FROM to its environment and restart it.');
  }

  const origin = publicOrigin(request);
  const results: { id: string; ok: boolean; error?: string }[] = [];
  for (const [n, id] of ids.entries()) {
    try {
      if (action === 'invite') {
        if (n > 0) await pause(600);
        const person = getPerson(id);
        if (!person) {
          results.push({ id, ok: false, error: 'No such person' });
          continue;
        }
        const sent = await sendInviteNow(person, origin, auth.auth.account.id);
        results.push(sent.ok ? { id, ok: true } : { id, ok: false, error: sent.error });
      } else if (action === 'delete') {
        await deletePerson(id);
        results.push({ id, ok: true });
      } else {
        await setBlocked(id, action === 'block');
        results.push({ id, ok: true });
      }
    } catch (err) {
      if (err instanceof BlockColumnMissingError) return badRequest(err.message);
      results.push({ id, ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  }
  return ok({ results });
});
