import { badRequest, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { parseCategory } from '@/lib/categories';
import { normaliseCohortLabel } from '@/lib/cohorts';
import { store } from '@/lib/data/store';
import { groupRows, importGroups, parseGroupRows, programmeOf } from '@/lib/data/import-groups';
import { homeProgramme } from '@/lib/db';
import { getUsers } from '@/lib/auth/store';

const MAX_ROWS = 2000;

/**
 * POST /api/admin/groups — { rows, cohort, category, preview? }
 * Loads groups matched outside the platform (one mentor, a few SYPs each) as
 * they are. With preview, reports what would happen and writes nothing.
 */
export const POST = withStore(async (request: Request) => {
  const auth = await guard('platform.admin');
  if (!auth.ok) return auth.response;

  const body = await readJson<{ rows?: unknown; cohort?: unknown; category?: unknown; preview?: unknown }>(request);
  const preview = body?.preview === true;
  if (!preview) {
    const limited = rateLimit(request, LIMITS.bulkImport, 'groups-import', auth.auth.account.id);
    if (limited) return limited;
  }

  const category = parseCategory(body?.category);
  if (!category) return badRequest('Choose General programme or Women Mentoring Women.');
  const label = typeof body?.cohort === 'string' ? normaliseCohortLabel(body.cohort) : null;
  const cohort = label ? store.cohorts.find((c) => c.label.toLowerCase() === label.toLowerCase()) : undefined;
  if (!cohort) return badRequest('Choose a mentorship year that exists.');

  const raw = Array.isArray(body?.rows)
    ? body.rows.filter((r): r is Record<string, unknown> => !!r && typeof r === 'object' && !Array.isArray(r))
    : [];
  if (raw.length === 0) return badRequest('That sheet has no rows.');
  if (raw.length > MAX_ROWS) return badRequest(`At most ${MAX_ROWS} rows at a time.`);

  const parsed = parseGroupRows(raw);
  if (parsed.missing.length) {
    return badRequest(
      `The sheet needs these columns: ${parsed.missing.join(', ')}. Upload the "Groups" sheet, with one row per person.`,
    );
  }
  const { groups, errors } = groupRows(parsed.rows);
  const rowErrors = [...parsed.errors, ...errors].sort((a, b) => a.line - b.line);
  if (groups.length === 0) {
    return badRequest(
      `No complete group could be read. ${rowErrors.slice(0, 3).map((e) => `Row ${e.line}: ${e.error}`).join('; ')}`,
    );
  }

  // The mentors' programme: an admin may belong to none, and people saved
  // under none can't be paired with anyone who has one.
  const programmeId = programmeOf(groups, homeProgramme(auth.auth.user));
  if (!programmeId) {
    return badRequest("These mentors are in more than one programme, so it isn't clear which one the groups belong to.");
  }
  const withLogin = new Set((await getUsers()).map((u) => u.personId).filter((id): id is string => !!id));
  const summary = await importGroups(
    groups,
    { programmeId, cohort: cohort.label, category, decidedBy: auth.auth.user.id, withLogin },
    !preview,
  );
  return ok({ preview, cohort: cohort.label, category, rowErrors, ...summary });
});
