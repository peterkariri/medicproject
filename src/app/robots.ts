import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site';

/**
 * Everything behind a session cookie gets no benefit from being crawled and
 * some of it shouldn't be — `/claim-account` carries a single-use invite code
 * in its query string, and letting a crawler fetch (and potentially cache or
 * expose in referrer logs) that URL is worth blocking even though nothing on
 * the site links to it publicly for a bot to find in the first place.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/api/',
        '/claim-account',
        '/forgot-password',
        '/login',
        '/signup',
        '/dashboard',
        '/coordinator',
        '/admin',
        '/institution',
        '/settings',
        '/workspace',
        '/messages',
        '/matching',
        '/network',
        '/archive',
        '/interventions',
        '/intelligence',
        '/roadmap',
        '/search',
        '/support',
        '/people',
      ],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
    host: siteUrl(),
  };
}
