import type { MetadataRoute } from 'next';
import { listPosts } from '@/lib/posts';
import { siteUrl } from '@/lib/site';

/** The public, unauthenticated pages worth a search engine's time. */
const PUBLIC_PATHS: { path: string; priority: number }[] = [
  { path: '/', priority: 1 },
  { path: '/programs', priority: 0.9 },
  { path: '/women-mentoring-women', priority: 0.8 },
  { path: '/about', priority: 0.7 },
  { path: '/contact', priority: 0.7 },
  { path: '/blog', priority: 0.7 },
  { path: '/team', priority: 0.6 },
  { path: '/partnerships', priority: 0.6 },
  { path: '/faq', priority: 0.6 },
  { path: '/privacy', priority: 0.3 },
  { path: '/terms', priority: 0.3 },
];

/**
 * Rebuilt hourly, and at once when a post changes (app/api/admin/posts).
 * Without this it was generated once per deploy, so a newly published post
 * never reached search engines until the next release.
 */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const lastModified = new Date();

  const pages = PUBLIC_PATHS.map(({ path, priority }) => ({
    url: `${base}${path}`,
    lastModified,
    priority,
  }));

  // Published posts only. A draft appearing here would be indexed before
  // anyone decided it was ready. Never allowed to break the sitemap: an
  // unreachable database should cost the post URLs, not the static pages.
  let posts: MetadataRoute.Sitemap = [];
  try {
    posts = (await listPosts({ status: 'published' })).map((post) => ({
      url: `${base}/blog/${post.slug}`,
      lastModified: new Date(post.updatedAt),
      priority: 0.5,
    }));
  } catch {
    posts = [];
  }

  return [...pages, ...posts];
}
