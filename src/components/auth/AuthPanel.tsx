'use client';

import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { PHOTOS, type Photo } from '@/lib/photos';

/**
 * The photographic half of the auth split.
 *
 * Each route gets its own picture and its own line, so signing up does not look
 * identical to resetting a password. Chosen on the client from the pathname:
 * the panel is decoration around a shared layout, and threading the route down
 * from the server would mean rebuilding the layout per page for a picture.
 */
const PANELS: Record<string, { photo: Photo; eyebrow: string; heading: string; body: string }> = {
  '/login': {
    photo: PHOTOS.authClinic,
    eyebrow: 'Welcome back',
    heading: 'Every mentorship, scored the same way — every week.',
    body: 'Cadence, goals, engagement, recency and reliability roll into one number that decides who needs attention today.',
  },
  '/signup': {
    photo: PHOTOS.authStudent,
    eyebrow: 'Join the platform',
    heading: 'Your training, tracked from first rotation to fellowship.',
    body: 'Pick your role, verify your email, and open a console built around the part of the work that is actually yours.',
  },
  '/forgot-password': {
    photo: PHOTOS.authWard,
    eyebrow: 'Account recovery',
    heading: 'Back into your console in a couple of minutes.',
    body: 'We send a single-use code to your registered address. Nothing changes until you enter it.',
  },
};

const FALLBACK = PANELS['/login']!;

const POINTS = [
  { title: 'Live health scoring', body: 'Derived on every read — never stale.' },
  { title: 'Explainable matching', body: 'Each recommendation cites its reasoning.' },
  { title: 'Programme triage', body: 'At-risk pairs surface before they lapse.' },
];

export function AuthPanel() {
  const pathname = usePathname();
  const panel = PANELS[pathname ?? ''] ?? FALLBACK;

  return (
    <aside className="relative hidden overflow-hidden lg:block">
      <Image
        src={panel.photo.src}
        alt={panel.photo.alt}
        width={panel.photo.width}
        height={panel.photo.height}
        sizes="50vw"
        priority
        className="absolute inset-0 h-full w-full object-cover"
      />
      {/* Navy wash, heaviest on the left where the copy sits and lifting toward
          the right so the photograph is actually visible. The panel is a
          reading surface first: white text needs the contrast to clear AA. */}
      <div
        className="absolute inset-0 bg-gradient-to-r from-primary/95 via-primary/85 to-primary/60"
        aria-hidden
      />

      <div className="relative flex h-full flex-col justify-center p-12 text-on-primary">
        <div className="max-w-md">
          <span className="mb-6 inline-flex items-center gap-2 rounded-full bg-on-primary/10 px-4 py-1.5 text-label-sm uppercase tracking-wider">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-secondary" />
            {panel.eyebrow}
          </span>

          <h2 className="font-display text-[30px] font-bold leading-tight">{panel.heading}</h2>
          <p className="mt-4 text-body-md opacity-80">{panel.body}</p>

          <ul className="mt-10 flex flex-col gap-5">
            {POINTS.map((point, index) => (
              <li key={point.title} className="flex gap-4">
                <span
                  aria-hidden
                  className="mt-0.5 font-display text-label-sm font-bold text-secondary"
                >
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div>
                  <p className="text-label-md font-semibold">{point.title}</p>
                  <p className="text-label-md opacity-75">{point.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </aside>
  );
}
