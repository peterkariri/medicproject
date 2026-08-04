import { badRequest, created, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import {
  createResearchProject,
  getCitationCount,
  getConferences,
  getGrants,
  getPublications,
  getResearchProjects,
} from '@/lib/db';

/** GET /api/research?ownerId=… — the full portfolio for one researcher. */
export async function GET(request: Request) {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const ownerId = url.searchParams.get('ownerId') ?? undefined;

  return ok({
    projects: getResearchProjects(ownerId),
    publications: getPublications(ownerId),
    grants: getGrants().sort((a, b) => b.matchScore - a.matchScore),
    conferences: getConferences(),
    citations: ownerId ? getCitationCount(ownerId) : 0,
  });
}

export async function POST(request: Request) {
  const auth = await guard('research.manage');
  if (!auth.ok) return auth.response;

  const body = await readJson<{ ownerId?: string; title?: string }>(request);
  if (!body?.ownerId || !body?.title?.trim()) {
    return badRequest('`ownerId` and `title` are required.');
  }
  return created(await createResearchProject({ ownerId: body.ownerId, title: body.title.trim() }));
}
