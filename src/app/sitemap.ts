import type { MetadataRoute } from 'next';

const SITE_URL = 'https://globalhealthworld.netlify.app';

/** The public, unauthenticated pages worth a search engine's time. */
const PUBLIC_PATHS: { path: string; priority: number }[] = [
  { path: '/', priority: 1 },
  { path: '/programs', priority: 0.9 },
  { path: '/women-mentoring-women', priority: 0.8 },
  { path: '/about', priority: 0.7 },
  { path: '/team', priority: 0.6 },
  { path: '/partnerships', priority: 0.6 },
  { path: '/faq', priority: 0.6 },
  { path: '/contact', priority: 0.7 },
  { path: '/privacy', priority: 0.3 },
  { path: '/terms', priority: 0.3 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return PUBLIC_PATHS.map(({ path, priority }) => ({
    url: `${SITE_URL}${path}`,
    lastModified,
    priority,
  }));
}
