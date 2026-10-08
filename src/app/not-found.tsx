import { LinkButton } from '@/components/ui/Button';

export const metadata = { title: 'Page not found' };

/**
 * The 404.
 *
 * Next's built-in fallback is an unbranded "404 | This page could not be
 * found" on a white page, which on a site themed this dark reads as a broken
 * deployment rather than a missing page. This says the same thing in the
 * product's own voice, and gives somewhere to go next — a dead end with no
 * exit is the part people actually complain about.
 *
 * The globe keeps turning: `animate-spin` at a slow duration, dropped
 * entirely for anyone who has asked their system for reduced motion, since a
 * perpetual rotation is exactly the kind of thing that setting exists for.
 */
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <span
        className="animate-[spin_6s_linear_infinite] text-6xl motion-reduce:animate-none"
        aria-hidden
      >
        🌍
      </span>

      <div className="flex max-w-md flex-col gap-2">
        <p className="text-label-lg font-bold uppercase tracking-[0.2em] text-secondary">404</p>
        <h1 className="text-headline-md text-primary">This page could not be found</h1>
        <p className="text-body-md text-on-surface-variant">
          The link may be out of date, or the page may have moved. Everything else is still
          where you left it.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <LinkButton href="/">Back to the homepage</LinkButton>
        <LinkButton href="/programs" variant="outline">
          Explore the programme
        </LinkButton>
      </div>
    </div>
  );
}
