import { badRequest, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { closeCohort, cohortOverview, createCohort, setActiveCohort, tagUntagged } from '@/lib/cohort-admin';

/** GET /api/admin/cohorts — every cohort year with its counts, and who is still untagged. */
export const GET = withStore(async () => {
  const auth = await guard('platform.admin');
  if (!auth.ok) return auth.response;
  return ok(cohortOverview());
});

/**
 * POST /api/admin/cohorts — { action, label }.
 *   create    add a cohort year
 *   activate  make it current (label null: show every year)
 *   tag       file every untagged mentor and SYP under it
 *   close     mark its still-active pairings completed
 * None of these delete anything.
 */
export const POST = withStore(async (request: Request) => {
  const auth = await guard('platform.admin');
  if (!auth.ok) return auth.response;

  const body = await readJson<{ action?: string; label?: unknown }>(request);
  const run = {
    create: createCohort,
    activate: setActiveCohort,
    tag: tagUntagged,
    close: closeCohort,
  }[body?.action ?? ''];
  if (!run) return badRequest('Send an action: create, activate, tag or close.');

  const result = await run(body?.label ?? null);
  if (!result.ok) return badRequest(result.error);
  return ok({ message: result.message, ...cohortOverview() });
});
