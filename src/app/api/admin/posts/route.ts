import { revalidatePath } from 'next/cache';
import { badRequest, created, notFound, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { createPost, deletePost, listPosts, updatePost } from '@/lib/posts';
import { DEMO_PROGRAMME_ID } from '@/lib/seed';
import type { PostStatus } from '@/lib/types';

const isStatus = (v: unknown): v is PostStatus => v === 'draft' || v === 'published';

/**
 * The public blog, its posts and the sitemap are served from cache; after any
 * change to a post they're rebuilt on the next visit, so a publish shows at
 * once instead of when the cache happens to expire.
 */
function refreshPublicBlog() {
  // Best effort: the post is already saved, and a failed refresh only means
  // the cached pages catch up on their own five-minute timer.
  try {
    revalidatePath('/blog');
    revalidatePath('/blog/[slug]', 'page');
    revalidatePath('/sitemap.xml');
  } catch (error) {
    console.warn('[posts] could not refresh the cached blog:', error);
  }
}

/** GET /api/admin/posts — every post, drafts included. */
export const GET = withStore(async () => {
  const auth = await guard('platform.admin');
  if (!auth.ok) return auth.response;
  return ok(await listPosts());
});

/** POST /api/admin/posts — write a new post. */
export const POST = withStore(async (request: Request) => {
  const auth = await guard('platform.admin');
  if (!auth.ok) return auth.response;

  const limited = rateLimit(request, LIMITS.adminAccount, 'admin-posts', auth.auth.account.id);
  if (limited) return limited;

  const body = await readJson<{
    title?: string;
    excerpt?: string;
    body?: string;
    slug?: string;
    coverImage?: string;
    tags?: string[];
    status?: unknown;
  }>(request);

  if (!body?.title?.trim()) return badRequest('A post needs a title.');
  if (!body.body?.trim()) return badRequest('A post needs some content.');
  if (!isStatus(body.status)) return badRequest('Status must be "draft" or "published".');

  const post = await createPost({
    programmeId: DEMO_PROGRAMME_ID,
    title: body.title,
    // Falls back to the opening of the body so the index never shows a blank
    // card, and the meta description is never empty.
    excerpt: body.excerpt?.trim() || body.body.replace(/[#>*`_-]/g, '').trim().slice(0, 180),
    body: body.body,
    slug: body.slug,
    coverImage: body.coverImage ?? null,
    tags: Array.isArray(body.tags) ? body.tags.filter((t) => typeof t === 'string') : [],
    status: body.status,
    authorId: auth.auth.account.id,
    authorName: auth.auth.user.name,
  });

  refreshPublicBlog();
  return created(post);
});

/** PATCH /api/admin/posts — edit, publish or unpublish. */
export const PATCH = withStore(async (request: Request) => {
  const auth = await guard('platform.admin');
  if (!auth.ok) return auth.response;

  const limited = rateLimit(request, LIMITS.adminAccount, 'admin-posts', auth.auth.account.id);
  if (limited) return limited;

  const body = await readJson<{
    id?: string;
    title?: string;
    excerpt?: string;
    body?: string;
    slug?: string;
    coverImage?: string;
    tags?: string[];
    status?: unknown;
  }>(request);

  if (!body?.id) return badRequest('Which post?');
  if (body.status !== undefined && !isStatus(body.status)) {
    return badRequest('Status must be "draft" or "published".');
  }

  const updated = await updatePost(body.id, {
    ...(body.title !== undefined ? { title: body.title } : {}),
    ...(body.excerpt !== undefined ? { excerpt: body.excerpt } : {}),
    ...(body.body !== undefined ? { body: body.body } : {}),
    ...(body.slug !== undefined ? { slug: body.slug } : {}),
    ...(body.coverImage !== undefined ? { coverImage: body.coverImage } : {}),
    ...(body.tags !== undefined ? { tags: body.tags } : {}),
    ...(isStatus(body.status) ? { status: body.status } : {}),
  });

  if (!updated) return notFound('That post no longer exists.');
  refreshPublicBlog();
  return ok(updated);
});

/** DELETE /api/admin/posts?id=… */
export const DELETE = withStore(async (request: Request) => {
  const auth = await guard('platform.admin');
  if (!auth.ok) return auth.response;

  const id = new URL(request.url).searchParams.get('id');
  if (!id) return badRequest('Which post?');

  await deletePost(id);
  refreshPublicBlog();
  return ok({ deleted: id });
});
