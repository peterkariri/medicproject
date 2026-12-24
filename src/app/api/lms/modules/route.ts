import { created, readJson } from '@/lib/api';
import { withStore } from '@/lib/api-scope';
import { createModule } from '@/lib/lms';
import { guardLms, outcome } from '@/lib/lms-api';

/** POST /api/lms/modules — `{ track: 'general' | 'wmw', title, description? }`. Admins only, at the end of the track. */
export const POST = withStore(async (request: Request) => {
  const auth = await guardLms('lms.author', { write: true });
  if (!auth.ok) return auth.response;
  const body = (await readJson<Record<string, unknown>>(request)) ?? {};
  return outcome(await createModule(auth.auth.user, body), created);
});
