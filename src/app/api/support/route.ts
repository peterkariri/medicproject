import { badRequest, created, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { createTicket, getSupportArticles, getTickets } from '@/lib/db';
import { withStore } from '@/lib/api-scope';

/** GET /api/support — the caller's own tickets plus the help articles. */
export const GET = withStore(async () => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  return ok({ articles: getSupportArticles(), tickets: getTickets(auth.auth.user.id) });
});

/** POST /api/support — files a support request against the caller's profile. */
export const POST = withStore(async (request: Request) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const body = await readJson<{ category?: string; subject?: string; body?: string }>(request);
  if (!body?.subject?.trim() || !body?.body?.trim()) {
    return badRequest('A subject and a description are required.');
  }

  const ticket = await createTicket({
    personId: auth.auth.user.id,
    category: body.category?.trim() || 'General',
    subject: body.subject.trim(),
    body: body.body.trim(),
  });

  return created(ticket);
});
