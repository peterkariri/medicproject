import { randomId } from './auth/crypto';
import { store } from './data/store';
import { assertOk, supabase, TABLES } from './supabase';
import type { Post, PostStatus } from './types';

/**
 * Blog post persistence.
 *
 * Like `invites` and `applications`, `hydrate()` never touches this table:
 * the public index and the admin list both read it directly, so there is no
 * "load into every request's store" case. Falls back to the in-memory array
 * when Supabase is unconfigured, so the blog works in local dev and tests.
 */

/**
 * URL segment from a title.
 *
 * Decomposes accents rather than dropping them, so "Mentorías en Perú"
 * becomes `mentorias-en-peru` instead of `mentor-as-en-per`.
 */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Appends -2, -3 … until the slug is free. */
export async function uniqueSlug(base: string, excludingId?: string): Promise<string> {
  const root = slugify(base) || 'post';
  for (let n = 1; n < 100; n++) {
    const candidate = n === 1 ? root : `${root}-${n}`;
    const existing = await getPostBySlug(candidate, { includeDrafts: true });
    if (!existing || existing.id === excludingId) return candidate;
  }
  return `${root}-${Date.now()}`;
}

export async function listPosts(options?: {
  status?: PostStatus;
  limit?: number;
}): Promise<Post[]> {
  const limit = options?.limit ?? 200;

  if (supabase) {
    let query = supabase.from(TABLES.posts).select('*').limit(limit);
    if (options?.status) query = query.eq('status', options.status);
    const { data, error } = await query.order('createdAt', { ascending: false });
    assertOk(TABLES.posts, error);
    const rows = (data as Post[] | null) ?? [];
    return options?.status === 'published' ? sortPublished(rows) : rows;
  }

  const rows = store.posts.filter((p) => !options?.status || p.status === options.status);
  return (options?.status === 'published'
    ? sortPublished(rows)
    : [...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  ).slice(0, limit);
}

/** Newest published first; a published post always has a publishedAt. */
const sortPublished = (rows: Post[]) =>
  [...rows].sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));

export async function getPostBySlug(
  slug: string,
  options?: { includeDrafts?: boolean },
): Promise<Post | null> {
  const target = slug.trim().toLowerCase();

  if (supabase) {
    let query = supabase.from(TABLES.posts).select('*').ilike('slug', target);
    if (!options?.includeDrafts) query = query.eq('status', 'published');
    const { data, error } = await query.maybeSingle();
    assertOk(TABLES.posts, error);
    return (data as Post | null) ?? null;
  }

  return (
    store.posts.find(
      (p) =>
        p.slug.toLowerCase() === target &&
        (options?.includeDrafts || p.status === 'published'),
    ) ?? null
  );
}

export async function getPost(id: string): Promise<Post | null> {
  if (supabase) {
    const { data, error } = await supabase.from(TABLES.posts).select('*').eq('id', id).maybeSingle();
    assertOk(TABLES.posts, error);
    return (data as Post | null) ?? null;
  }
  return store.posts.find((p) => p.id === id) ?? null;
}

export interface PostInput {
  programmeId: string;
  title: string;
  excerpt: string;
  body: string;
  slug?: string;
  coverImage?: string | null;
  tags?: string[];
  status: PostStatus;
  authorId: string | null;
  authorName: string;
}

export async function createPost(input: PostInput): Promise<Post> {
  const now = new Date().toISOString();
  const post: Post = {
    id: randomId('post'),
    programmeId: input.programmeId,
    slug: await uniqueSlug(input.slug?.trim() || input.title),
    title: input.title.trim(),
    excerpt: input.excerpt.trim(),
    body: input.body,
    coverImage: input.coverImage?.trim() || null,
    tags: input.tags ?? [],
    status: input.status,
    authorId: input.authorId,
    authorName: input.authorName,
    // Stamped on the transition to published, not on every save, so an edit
    // to a live post does not reshuffle it to the top of the index.
    publishedAt: input.status === 'published' ? now : null,
    createdAt: now,
    updatedAt: now,
  };

  if (supabase) {
    const { error } = await supabase.from(TABLES.posts).insert(post);
    assertOk(TABLES.posts, error);
  }
  store.posts.push(post);
  return post;
}

export async function updatePost(
  id: string,
  patch: Partial<Omit<PostInput, 'programmeId' | 'authorId' | 'authorName'>>,
): Promise<Post | null> {
  const existing = await getPost(id);
  if (!existing) return null;

  const next: Partial<Post> = { updatedAt: new Date().toISOString() };
  if (patch.title !== undefined) next.title = patch.title.trim();
  if (patch.excerpt !== undefined) next.excerpt = patch.excerpt.trim();
  if (patch.body !== undefined) next.body = patch.body;
  if (patch.coverImage !== undefined) next.coverImage = patch.coverImage?.trim() || null;
  if (patch.tags !== undefined) next.tags = patch.tags;
  if (patch.slug !== undefined && slugify(patch.slug) !== existing.slug) {
    next.slug = await uniqueSlug(patch.slug, id);
  }
  if (patch.status !== undefined) {
    next.status = patch.status;
    // First publish stamps the date; unpublishing clears it so a later
    // republish is ordered by when it actually went live again.
    if (patch.status === 'published' && !existing.publishedAt) {
      next.publishedAt = next.updatedAt;
    } else if (patch.status === 'draft') {
      next.publishedAt = null;
    }
  }

  if (supabase) {
    const { error } = await supabase.from(TABLES.posts).update(next).eq('id', id);
    assertOk(TABLES.posts, error);
  }
  const local = store.posts.find((p) => p.id === id);
  if (local) Object.assign(local, next);

  return { ...existing, ...next };
}

export async function deletePost(id: string): Promise<void> {
  if (supabase) {
    const { error } = await supabase.from(TABLES.posts).delete().eq('id', id);
    assertOk(TABLES.posts, error);
  }
  const idx = store.posts.findIndex((p) => p.id === id);
  if (idx !== -1) store.posts.splice(idx, 1);
}
