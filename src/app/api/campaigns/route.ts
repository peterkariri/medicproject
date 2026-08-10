import { badRequest, created, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { closeCampaign, createCampaign, getCampaigns, getPerson } from '@/lib/db';
import type { Specialty } from '@/lib/types';
import { withStore } from '@/lib/api-scope';

const decorate = (id: string) => getPerson(id)?.name ?? 'Programme office';

/** GET /api/campaigns — recruitment drives opened from coordinator insights. */
export const GET = withStore(async () => {
  const auth = await guard('programme.view');
  if (!auth.ok) return auth.response;

  return ok({
    items: getCampaigns().map((c) => ({ ...c, createdByName: decorate(c.createdBy) })),
  });
});

export const POST = withStore(async (request: Request) => {
  const auth = await guard('programme.intervene');
  if (!auth.ok) return auth.response;

  const body = await readJson<{
    title?: string;
    specialty?: Specialty | 'All specialties';
    target?: number;
    note?: string;
  }>(request);

  if (!body?.title?.trim()) return badRequest('A campaign title is required.');

  const campaign = await createCampaign({
    title: body.title.trim(),
    specialty: body.specialty ?? 'All specialties',
    target: Number.isFinite(body.target) ? Number(body.target) : 10,
    note: body.note?.trim() ?? '',
    createdBy: auth.auth.user.id,
  });

  return created({ ...campaign, createdByName: decorate(campaign.createdBy) });
});

export const PATCH = withStore(async (request: Request) => {
  const auth = await guard('programme.intervene');
  if (!auth.ok) return auth.response;

  const body = await readJson<{ id?: string }>(request);
  if (!body?.id) return badRequest('`id` is required.');

  const campaign = await closeCampaign(body.id);
  return campaign ? ok(campaign) : badRequest('Unknown campaign.');
});
