import { badRequest, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { mailerConfigured } from '@/lib/auth/mailer';
import { parseCategory } from '@/lib/categories';
import { publicOrigin } from '@/lib/public-origin';
import { letterStatus, MailLogMissingError, sendLetters, type LetterKind, type LetterRole } from '@/lib/letters';

const LETTER_SETS = ['people', 'institutions', 'mentorships', 'meetings', 'cohorts'] as const;

function audienceFrom(cohort: unknown, category: unknown) {
  const c = parseCategory(category);
  if (typeof cohort !== 'string' || !cohort.trim() || cohort.length > 40) return null;
  if (!c) return null;
  return { cohort: cohort.trim(), category: c };
}

const failure = (err: unknown) => {
  if (err instanceof MailLogMissingError) return badRequest(err.message);
  throw err;
};

/** GET /api/admin/letters?cohort=2027&category=wmw — how many invites and match letters are still to send. */
export const GET = withStore(async (request: Request) => {
  const auth = await guard('platform.admin', [...LETTER_SETS]);
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const audience = audienceFrom(url.searchParams.get('cohort'), url.searchParams.get('category'));
  if (!audience) return badRequest('Pick a year and a programme.');
  try {
    return ok(await letterStatus(audience));
  } catch (err) {
    return failure(err);
  }
});

/**
 * POST /api/admin/letters — { kind: 'invite' | 'match', role, cohort, category, skip? }
 * Sends the next few letters still owed and says how many remain.
 */
export const POST = withStore(async (request: Request) => {
  const auth = await guard('platform.admin', [...LETTER_SETS]);
  if (!auth.ok) return auth.response;

  const body = await readJson<{ kind?: string; role?: string; cohort?: unknown; category?: unknown; skip?: unknown }>(request);
  const kind = body?.kind === 'invite' || body?.kind === 'match' ? (body.kind as LetterKind) : null;
  const role = body?.role === 'mentor' || body?.role === 'mentee' ? (body.role as LetterRole) : null;
  const audience = audienceFrom(body?.cohort, body?.category);
  if (!kind || !role || !audience) return badRequest('Send kind, role, cohort and category.');

  if (!mailerConfigured()) {
    return badRequest(
      'Email is not set up on this server, so nothing was sent. Add RESEND_API_KEY and MAIL_FROM (or SMTP settings) to its environment and restart it.',
    );
  }

  const skip = Array.isArray(body?.skip) ? body.skip.filter((s): s is string => typeof s === 'string').slice(0, 2000) : [];
  try {
    return ok(
      await sendLetters({
        kind,
        role,
        audience,
        origin: publicOrigin(request),
        createdBy: auth.auth.account.id,
        skip,
      }),
    );
  } catch (err) {
    return failure(err);
  }
});
