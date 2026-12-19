import { revalidatePath } from 'next/cache';
import { badRequest, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { resetCorpus } from '@/lib/assistant/corpus';
import { loadSiteSettings, resetSiteSettings, saveSiteSettings } from '@/lib/site-settings';

/** GET /api/admin/settings — the calendar and application form links in force. */
export const GET = withStore(async () => {
  const auth = await guard('platform.admin');
  if (!auth.ok) return auth.response;
  return ok(await loadSiteSettings());
});

/**
 * PUT /api/admin/settings — { part: 'calendar' | 'forms', value } to save,
 * or { part, reset: true } to go back to the built-in defaults.
 */
export const PUT = withStore(async (request: Request) => {
  const auth = await guard('platform.admin');
  if (!auth.ok) return auth.response;

  const body = await readJson<{ part?: string; value?: unknown; reset?: boolean }>(request);
  const part = body?.part;
  if (part !== 'calendar' && part !== 'forms') return badRequest('Send part: calendar or forms.');

  const result = body?.reset
    ? await resetSiteSettings(part, auth.auth.account.id)
    : await saveSiteSettings(part, body?.value, auth.auth.account.id);
  if (!result.ok) return badRequest(result.error);

  // Every public page shows the calendar (the banner) — rebuild them all now
  // rather than in up to an hour, and let the assistant read the change.
  resetCorpus();
  try {
    revalidatePath('/', 'layout');
  } catch {
    // Outside a Next.js request (tests).
  }
  return ok(result.settings);
});
