import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';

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

export function SiteFooter() {
  return (
    <footer className="border-t border-outline-variant/30 bg-surface-container-low">
      <div className="mx-auto grid max-w-content gap-10 px-gutter py-16 md:grid-cols-2 md:px-container-margin lg:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-on-primary">
              <Icon name="local_hospital" filled />
            </span>
            <span className="leading-tight">
              <span className="block text-body-lg font-bold tracking-tight text-primary">
                Global Health
              </span>
              <span className="block text-label-sm text-on-surface-variant">
                Career Intelligence
              </span>
            </span>
          </div>
          <p className="max-w-sm text-label-md text-on-surface-variant">
            Mentorship health scoring, explainable matching and longitudinal career tracking for
            clinical training programmes worldwide.
          </p>
        </div>

        {COLUMNS.map((column) => (
          <div key={column.title}>
            <h3 className="mb-4 text-label-md font-semibold uppercase tracking-wider text-primary">
              {column.title}
            </h3>
            <ul className="flex flex-col gap-2">
              {column.links.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-label-md text-on-surface-variant transition-colors hover:text-primary"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-outline-variant/30">
        <div className="mx-auto flex max-w-content flex-col justify-between gap-2 px-gutter py-5 text-label-sm text-on-surface-variant md:flex-row md:px-container-margin">
          <p>© {new Date().getFullYear()} Global Health Mentorship Platform.</p>
          <p className="flex items-center gap-1.5">
            <Icon name="lock" size={14} />
            Two-factor authentication on every account.
          </p>
        </div>
      </div>
    </footer>
  );
}
