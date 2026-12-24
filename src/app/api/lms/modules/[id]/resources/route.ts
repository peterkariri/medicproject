import { badRequest, created, readJson, type RouteContext } from '@/lib/api';
import { withStore } from '@/lib/api-scope';
import { addLinkResource, addPdfResource, resourceView } from '@/lib/lms';
import { MAX_PDF_BYTES, looksLikePdf } from '@/lib/lms-files';
import { guardTrackModule, outcome } from '@/lib/lms-api';

/**
 * POST /api/lms/modules/:id/resources
 *
 *   JSON `{ kind: 'link', title?, url, note? }` — a link to a video or page. Videos
 *   are never uploaded, only linked.
 *   multipart form `file` (+ `title`, `note`) — a PDF, up to 15 MB, checked by its
 *   bytes rather than the type the browser claims.
 */
export const POST = withStore(async (request: Request, ctx: RouteContext<{ id: string }>) => {
  const { id } = await ctx.params;
  const guarded = await guardTrackModule(id, { write: true });
  if (!guarded.ok) return guarded.response;
  const { mod } = guarded;

  const type = request.headers.get('content-type') ?? '';
  if (type.startsWith('multipart/form-data')) {
    // Refuse oversized uploads before reading them into memory.
    const length = Number(request.headers.get('content-length') ?? 0);
    if (length > MAX_PDF_BYTES + 64 * 1024) return badRequest('PDFs can be up to 15 MB.');
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return badRequest('Could not read the upload. Try again.');
    }
    const file = form.get('file');
    if (!file || typeof file === 'string') return badRequest('Choose a PDF to upload.');
    if (file.size === 0) return badRequest('That file is empty.');
    if (file.size > MAX_PDF_BYTES) return badRequest('PDFs can be up to 15 MB.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!looksLikePdf(bytes)) {
      return badRequest('Only PDF files can be uploaded. For a video, add a link instead.');
    }
    const title = form.get('title');
    const note = form.get('note');
    return outcome(
      await addPdfResource(mod, {
        title: typeof title === 'string' && title.trim() ? title : undefined,
        note: typeof note === 'string' ? note : undefined,
        fileName: file.name,
        bytes,
      }),
      (r) => created(resourceView(r)),
    );
  }

  const body = await readJson<{ kind?: string; title?: unknown; url?: unknown; note?: unknown }>(request);
  if (!body) return badRequest('Send a link as JSON, or a PDF as a form upload.');
  if (body.kind !== undefined && body.kind !== 'link') {
    return badRequest('Upload PDFs as a file; everything else is added as a link.');
  }
  return outcome(
    await addLinkResource(mod, { title: body.title || undefined, url: body.url, note: body.note }),
    (r) => created(resourceView(r)),
  );
});
