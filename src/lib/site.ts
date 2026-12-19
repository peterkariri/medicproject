/**
 * Organisation details, in one place.
 *
 * These were hard-coded across eight files as hello@ghmp.health — a domain
 * with no MX record, so it cannot receive mail. Every message sent through
 * the contact form was being addressed to a mailbox that does not exist.
 *
 * The defaults are the real details from ghmentorships.org. Once the new
 * domain has a mailbox, set CONTACT_INBOX (server, where contact-form mail is
 * delivered) and change `contactEmail` below (shown publicly) — no other file
 * needs touching.
 */
export const SITE = {
  name: 'Global Health Mentorships',
  shortName: 'GHMe',
  contactEmail: 'globalhealthmentorships@gmail.com',
  location: 'Copenhagen, Denmark',
  socials: [
    { label: 'LinkedIn', href: 'https://www.linkedin.com/company/global-health-mentorships', handle: 'Global Health Mentorships' },
    { label: 'Instagram', href: 'https://www.instagram.com/ghmentorships/', handle: '@ghmentorships' },
    { label: 'X', href: 'https://x.com/GHMentorships', handle: '@GHMentorships' },
    { label: 'Facebook', href: 'https://www.facebook.com/ghmentorships/', handle: 'ghmentorships' },
  ],
} as const;

/** Where contact-form messages are delivered. Server-only override. */
export const contactInbox = () => process.env.CONTACT_INBOX?.trim() || SITE.contactEmail;

// The cohort calendar and application forms live in ./calendar, where the
// admin's edits are applied over the defaults.
export {
  APPLICATION_FORMS,
  COHORT,
  cohortStage,
  longDate,
  type CohortStage,
} from './calendar';

/**
 * The canonical origin, for the sitemap, robots.txt, canonical links, share
 * cards and structured data — one answer everywhere. SITE_URL wins (set it
 * once a custom domain is canonical); otherwise Netlify's build-time URL,
 * which is the production address. The fallback is the live Netlify site,
 * not the old Wix domain: pointing search engines at a site that has moved
 * on is worse than pointing them nowhere.
 */
export function siteUrl(): string {
  const explicit = process.env.SITE_URL?.trim() || process.env.URL?.trim();
  return (explicit || 'https://globalhealthworld.netlify.app').replace(/\/$/, '');
}

/**
 * The public pages: where the site assistant appears, what it may link to,
 * and the only paths the anonymous page counter accepts.
 */
export const PUBLIC_PAGES = [
  '/about',
  '/programs',
  '/team',
  '/women-mentoring-women',
  '/partnerships',
  '/blog',
  '/faq',
  '/contact',
  '/privacy',
  '/terms',
] as const;

export const isPublicPath = (path: string) =>
  path === '/' || PUBLIC_PAGES.some((p) => path === p || path.startsWith(`${p}/`));
