import Link from 'next/link';
import { LinkButton } from '@/components/ui/Button';
import { BrandMark } from './BrandMark';

const COLUMNS = [
  {
    title: 'Platform',
    links: [
      { label: 'Mentorship health', href: '#platform' },
      { label: 'Matching engine', href: '#platform' },
      { label: 'Meeting workspace', href: '#platform' },
      { label: 'Career roadmap', href: '#platform' },
    ],
  },
  {
    title: 'Consoles',
    links: [
      { label: 'Mentee', href: '#consoles' },
      { label: 'Mentor', href: '#consoles' },
      { label: 'Coordinator', href: '#consoles' },
      { label: 'Institution', href: '#consoles' },
    ],
  },
  {
    title: 'Account',
    links: [
      { label: 'Sign in', href: '/login' },
      { label: 'Create account', href: '/signup' },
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
            <BrandMark tone="light" />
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
            href="/signup"
            variant="inverse"
            className="w-full rounded-full px-6 py-3 lg:w-auto"
          >
            Get started
            <span aria-hidden>→</span>
          </LinkButton>
        </div>
      </div>

      <div className="border-t border-on-primary/20">
        <div className="mx-auto flex max-w-content flex-col justify-between gap-2 px-gutter py-5 text-label-sm opacity-70 md:flex-row md:px-container-margin">
          <p>© {new Date().getFullYear()} Global Health Mentorship Platform.</p>
          <p>Two-factor authentication on every account.</p>
        </div>
      </div>
    </footer>
  );
}
