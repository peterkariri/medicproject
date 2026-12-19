import { ok } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { activeCohort } from '@/lib/cohorts';
import { store } from '@/lib/data/store';

/** GET /api/cohorts — the cohort years, for the import dialog's picker. */
export const GET = withStore(async () => {
  const auth = await guard('roster.import');
  if (!auth.ok) return auth.response;
  return ok({
    labels: [...store.cohorts].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((c) => c.label),
    current: activeCohort()?.label ?? null,
  });
});
