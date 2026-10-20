import Link from 'next/link';
import { LinkButton } from '@/components/ui/Button';
import { BrandMark } from './BrandMark';
import { SocialIcon } from './SocialIcon';
import { SITE } from '@/lib/site';

const COLUMNS = [
  {
    title: 'The organisation',
    links: [
      { label: 'About us', href: '/about' },
      { label: 'Our team', href: '/team' },
      { label: 'Partnerships', href: '/partnerships' },
      { label: 'Blog', href: '/blog' },
    ],
  },
  {
    title: 'Mentorship',
    links: [
      { label: 'How the programme works', href: '/programs' },
      { label: 'Women Mentoring Women', href: '/women-mentoring-women' },
      { label: 'Questions and answers', href: '/faq' },
      { label: 'Contact us', href: '/contact' },
    ],
  },
  {
    title: 'Members',
    links: [
      { label: 'Sign in', href: '/login' },
      { label: 'Reset your password', href: '/forgot-password' },
    ],
  },
];

/**
 * The closing block, on the hero's indigo night in both themes.
 *
 * Pinned to --brand-night rather than bg-primary: in the dark theme primary is
 * a pale teal, which would have turned the footer into a light slab at the
 * bottom of a dark page.
 */
export function SiteFooter() {
  return (
    <footer className="bg-[rgb(var(--brand-night))] text-white">
      <div className="mx-auto grid max-w-content gap-12 px-gutter py-16 md:px-container-margin lg:grid-cols-[1.5fr_repeat(3,1fr)]">
        <div>
          <Link href="/" className="inline-flex items-center gap-3">
            <BrandMark />
            <span className="font-display text-body-lg font-bold tracking-tight">
              Global Health Mentorships
            </span>
          </Link>
          <p className="mt-5 max-w-sm text-label-md leading-relaxed text-white/75">
            Making mentoring visible at every level, and within reach of every student and young
            professional in global health — wherever they are.
          </p>

          <address className="mt-6 not-italic text-label-md text-white/75">
            <a className="underline-offset-4 hover:text-white hover:underline" href={`mailto:${SITE.contactEmail}`}>
              {SITE.contactEmail}
            </a>
            <span className="mt-1 block">{SITE.location}</span>
          </address>

          <ul className="mt-6 flex gap-2">
            {SITE.socials.map((s) => (
              <li key={s.label}>
                <a
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${SITE.shortName} on ${s.label} (${s.handle})`}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white/85 transition-colors hover:bg-[rgb(var(--brand-blue))] hover:text-[rgb(var(--brand-night))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--brand-blue))]"
                >
                  <SocialIcon name={s.label} className="h-4 w-4" />
                </a>
              </li>
            ))}
          </ul>
        </div>

        {COLUMNS.map((column) => (
          <div key={column.title}>
            <h3 className="mb-4 font-display text-label-md font-semibold text-[rgb(var(--brand-blue))]">
              {column.title}
            </h3>
            <ul className="flex flex-col gap-2.5">
              {column.links.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-label-md text-white/80 underline-offset-4 transition-colors hover:text-white hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-content flex-col justify-between gap-3 px-gutter py-6 text-label-sm text-white/60 md:flex-row md:items-center md:px-container-margin">
          <p>© {new Date().getFullYear()} {SITE.name}. A volunteer organisation since 2015.</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <Link href="/privacy" className="hover:text-white">Privacy policy</Link>
            <Link href="/terms" className="hover:text-white">Terms of service</Link>
            <LinkButton href="/contact" variant="accent" size="sm" className="rounded-full">
              How to apply
            </LinkButton>
          </div>
        </div>
      </div>
    </footer>
  );
}
