import { BrandMark } from '@/components/marketing/BrandMark';
import { LinkButton } from '@/components/ui/Button';

export const metadata = { title: 'Not found' };

/**
 * A missing record inside the signed-in app — a removed person, a stale link
 * to a match. Rendered within the app's layout, so the sidebar stays put and
 * the next step is wherever the person was going anyway.
 */
export default function AppNotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      {/* The brand's own globe, turning slowly — not an emoji, and still
          for anyone who has asked their system for reduced motion. */}
      <BrandMark className="h-20 w-20 animate-[spin_12s_linear_infinite] motion-reduce:animate-none" />
      <div className="flex max-w-md flex-col gap-2">
        <h1 className="text-headline-md">This page doesn&apos;t exist</h1>
        <p className="text-body-md text-on-surface-variant">
          What it showed may have been removed, or the link is out of date.
        </p>
      </div>
      <LinkButton href="/dashboard">Go to your dashboard</LinkButton>
    </div>
  );
}
