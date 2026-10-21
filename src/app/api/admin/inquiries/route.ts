import { badRequest, notFound, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { listInquiries, setInquiryStatus } from '@/lib/inquiries';
import type { InquiryStatus } from '@/lib/types';

const isStatus = (v: unknown): v is InquiryStatus => v === 'new' || v === 'replied' || v === 'archived';

/** GET /api/admin/inquiries — messages from the contact form, newest first. */
export const GET = withStore(async () => {
  const auth = await guard('platform.admin');
  if (!auth.ok) return auth.response;
  return ok(await listInquiries());
});

/** PATCH /api/admin/inquiries — mark a message replied, archived, or new again. */
export const PATCH = withStore(async (request: Request) => {
  const auth = await guard('platform.admin');
  if (!auth.ok) return auth.response;

  const body = await readJson<{ id?: string; status?: unknown }>(request);
  if (!body?.id || !isStatus(body.status)) return badRequest('Send an id and a status (new, replied or archived).');

  const updated = await setInquiryStatus(body.id, body.status);
  if (!updated) return notFound('That message no longer exists.');
  return ok(updated);
});
