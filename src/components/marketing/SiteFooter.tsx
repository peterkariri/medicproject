import Link from 'next/link';
import { LinkButton } from '@/components/ui/Button';
import { BrandMark } from './BrandMark';

const COLUMNS = [
  {
    title: 'Organisation',
    links: [
      { label: 'About us', href: '/about' },
      { label: 'Our team', href: '/team' },
      { label: 'Partnerships', href: '/partnerships' },
      { label: 'FAQ', href: '/faq' },
      { label: 'Contact us', href: '/contact' },
    ],
  },
  {
    title: 'Programmes',
    links: [
      { label: 'Get involved', href: '/programs' },
      { label: 'Women Mentoring Women', href: '/women-mentoring-women' },
      { label: 'Platform', href: '/#platform' },
      { label: 'Consoles', href: '/#consoles' },
    ],
  },
  {
    title: 'Account',
    links: [
      { label: 'Sign in', href: '/login' },
      { label: 'Apply now', href: '/contact' },
      { label: 'Reset password', href: '/forgot-password' },
    ],
  },
];

/**
 * Navy closing block.
 *
 * Inverted against the page so the layout ends on a deliberate edge rather than
 * fading out — and so the final call to action sits on the strongest contrast
 * available in the palette.
 */
export function SiteFooter() {
  return (
    <footer className="bg-primary text-on-primary">
      <div className="mx-auto grid max-w-content gap-10 px-gutter py-16 md:grid-cols-2 md:px-container-margin lg:grid-cols-[1.6fr_repeat(3,1fr)_auto]">
        <div>
          <div className="mb-5 flex items-center gap-3">
            <BrandMark />
            <span className="leading-tight">
              <span className="block text-body-lg font-bold tracking-tight">Global Health</span>
              <span className="block text-label-sm opacity-70">Career Intelligence</span>
            </span>
          </div>
          <p className="max-w-sm text-label-md opacity-75">
            Mentorship health scoring, explainable matching and longitudinal career tracking for
            clinical training programmes.
          </p>
          <p className="mt-6 text-label-sm opacity-60">
            <a className="hover:underline" href="mailto:hello@ghmp.health">
              hello@ghmp.health
            </a>
            <span aria-hidden className="mx-2">
              ·
            </span>
            Nairobi · Boston · Geneva
          </p>
        </div>

        {COLUMNS.map((column) => (
          <div key={column.title}>
            <h3 className="mb-4 text-label-sm font-semibold uppercase tracking-wider opacity-60">
              {column.title}
            </h3>
            <ul className="flex flex-col gap-2.5">
              {column.links.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-label-md opacity-85 transition-opacity hover:opacity-100 hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div className="md:col-span-2 lg:col-span-1 lg:self-start">
          <LinkButton
            href="/contact"
            variant="inverse"
            className="w-full rounded-full px-6 py-3 lg:w-auto"
          >
            Get started
            <span aria-hidden>→</span>
          </LinkButton>
        </div>
      </div>

      <div className="border-t border-on-primary/20">
        <div className="mx-auto flex max-w-content flex-col justify-between gap-3 px-gutter py-5 text-label-sm opacity-70 md:flex-row md:items-center md:px-container-margin">
          <p>© {new Date().getFullYear()} Global Health Mentorship Platform.</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <Link href="/privacy" className="hover:opacity-100">Privacy policy</Link>
            <Link href="/terms" className="hover:opacity-100">Terms of service</Link>
            <p>Two-factor authentication on every account.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
