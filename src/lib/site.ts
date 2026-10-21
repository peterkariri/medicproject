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

/**
 * The 2026–27 cohort calendar, from the programme committee's timeline deck.
 * The homepage reads where the year currently is from this, so the hero says
 * "SYP applications open 31 October" until they do, and then says they are
 * open — rather than carrying a date that goes stale the day after it passes.
 */
export const COHORT = {
  label: '2026–27',
  mentorCallOpens: '2026-09-30',
  menteeCallOpens: '2026-10-31',
  matchingMonth: 'November 2026',
  starts: '2027-01-02',
  ends: '2027-06-02',
} as const;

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

/** "2026-09-30" → "30 September 2026", for dates read from COHORT. */
export const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

export type CohortStage = { headline: string; detail: string };

/** Where the cohort year is on `today`, phrased for a prospective applicant. */
export function cohortStage(today = new Date()): CohortStage {
  const at = (iso: string) => new Date(`${iso}T00:00:00Z`).getTime();
  const t = today.getTime();
  if (t < at(COHORT.mentorCallOpens)) {
    return {
      headline: 'Applications for the 2026–27 cohort open soon',
      detail: 'Mentor applications open on 30 September; SYP applications follow on 31 October.',
    };
  }
  if (t < at(COHORT.menteeCallOpens)) {
    return {
      headline: 'Mentor applications are open',
      detail: 'SYP applications open on 31 October. Mentorship runs from 2 January to 2 June 2027.',
    };
  }
  if (t < at(COHORT.starts)) {
    return {
      headline: 'SYP applications are open',
      detail: `Selection and matching happen in ${COHORT.matchingMonth}; the cohort begins on 2 January 2027.`,
    };
  }
  if (t <= at(COHORT.ends)) {
    return {
      headline: 'The 2026–27 cohort is underway',
      detail: 'Mentorship runs until 2 June 2027. The next call for applications opens in the autumn.',
    };
  }
  return {
    headline: 'The 2026–27 cohort has finished',
    detail: 'The next call for mentors and SYPs opens in the autumn.',
  };
}
