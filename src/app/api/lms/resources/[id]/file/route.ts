import { NextResponse } from 'next/server';
import type { RouteContext } from '@/lib/api';
import { guard, noSuchRecord } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { SETS } from '@/lib/data/hydrate';
import { canOpenResource, getResource } from '@/lib/lms';
import { readLmsFile } from '@/lib/lms-files';

/**
 * GET /api/lms/resources/:id/file — the PDF itself.
 *
 * Served through the app, never from a public bucket, so the same check that
 * hides a locked stage's resources also guards the file: mentors and staff,
 * or an SYP whose stage is open. Anyone else gets a 404.
 */
export const GET = withStore(async (_request: Request, ctx: RouteContext<{ id: string }>) => {
  const auth = await guard(undefined, SETS.lms);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const resource = getResource(id);
  if (!resource || resource.kind !== 'pdf' || !resource.filePath) return noSuchRecord('file');
  if (!canOpenResource(auth.auth.user, resource)) return noSuchRecord('file');

  const bytes = await readLmsFile(resource.filePath);
  if (!bytes) return noSuchRecord('file');
  const name = (resource.fileName ?? 'document.pdf').replace(/["\\\r\n]/g, '_');
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Length': String(bytes.byteLength),
      'Content-Disposition': `inline; filename="${name.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
});
