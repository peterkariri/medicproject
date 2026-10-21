import type { Metadata } from 'next';
import { SITE, siteUrl } from './site';

/**
 * Everything a public page tells search engines and link previews about
 * itself: title, description, canonical URL, and the matching Open Graph and
 * Twitter fields. Without the last two, a shared link previews with whatever
 * the platform guesses; without a canonical, the same page reachable at two
 * addresses splits its ranking between them.
 *
 * The share image is app/opengraph-image.tsx, referenced explicitly: Next
 * drops an inherited file-based image as soon as a page sets openGraph
 * fields of its own, which every page here does.
 */
const SHARE_IMAGE = { url: '/opengraph-image', width: 1200, height: 630, alt: `${SITE.name} — Mentorship across borders` };

export function pageMeta({
  title,
  description,
  path,
  absoluteTitle = false,
}: {
  title: string;
  description: string;
  /** The page's own path, e.g. "/about". */
  path: string;
  /** For the homepage, whose title names the organisation already. */
  absoluteTitle?: boolean;
}): Metadata {
  const shareTitle = absoluteTitle ? title : `${title} — ${SITE.name}`;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      siteName: SITE.name,
      locale: 'en_GB',
      url: path,
      title: shareTitle,
      description,
      images: [SHARE_IMAGE],
    },
    twitter: { card: 'summary_large_image', site: '@GHMentorships', title: shareTitle, description, images: [SHARE_IMAGE.url] },
  };
}

/**
 * schema.org data for the organisation and the site, on every page: what a
 * search engine needs to show the right name, logo and social profiles.
 */
export function organisationLd() {
  const base = siteUrl();
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'NGO',
        '@id': `${base}/#organization`,
        name: SITE.name,
        alternateName: SITE.shortName,
        url: base,
        logo: `${base}/icon.png`,
        email: SITE.contactEmail,
        foundingDate: '2015',
        description:
          'A volunteer-run nonprofit pairing students and young professionals in global health with experienced mentors in other countries, online.',
        address: { '@type': 'PostalAddress', addressLocality: 'Copenhagen', addressCountry: 'DK' },
        sameAs: SITE.socials.map((s) => s.href),
      },
      {
        '@type': 'WebSite',
        '@id': `${base}/#website`,
        url: base,
        name: SITE.name,
        inLanguage: 'en',
        publisher: { '@id': `${base}/#organization` },
      },
    ],
  };
}
