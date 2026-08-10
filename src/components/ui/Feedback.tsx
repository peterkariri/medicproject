import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from './Icon';

/** Shimmering placeholder used while client panels hydrate. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-lg bg-surface-container-high',
        'after:absolute after:inset-0 after:animate-shimmer after:bg-gradient-to-r after:from-transparent after:via-surface-container-lowest/60 after:to-transparent',
        className,
      )}
      aria-hidden
    />
  );
}

export function EmptyState({
  icon = 'inventory_2',
  title,
  description,
  action,
  className,
}: {
  icon?: IconName;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-outline-variant/50 px-6 py-12 text-center',
        className,
      )}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container text-on-surface-variant">
        <Icon name={icon} />
      </span>
      <div>
        <p className="text-body-lg font-semibold text-primary">{title}</p>
        {description && (
          <p className="mx-auto mt-1 max-w-sm text-label-md text-on-surface-variant">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

/** Left-accented callout — the AI insight treatment from the design system. */
export function Callout({
  eyebrow,
  title,
  children,
  icon = 'tips_and_updates',
  actions,
  className,
}: {
  eyebrow?: string;
  title: string;
  children: ReactNode;
  icon?: IconName;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-l-md rounded-r-3xl border-l-4 border-tertiary-container bg-surface-container-low p-6 shadow-sm',
        className,
      )}
    >
      <div
        className="pointer-events-none absolute right-0 top-0 h-32 w-32 rounded-bl-full bg-primary-fixed/20"
        aria-hidden
      />
      <div className="relative flex gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
          <Icon name={icon} />
        </span>
        <div className="min-w-0">
          {/* The badge uses `text-primary`, not `on-primary-container`: the
              latter is the ink for an *opaque* container, and at 20% alpha the
              surface behind wins, collapsing the pairing to 2.1:1. */}
          {eyebrow && (
            <span className="mb-1 inline-block rounded bg-primary-container/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
              {eyebrow}
            </span>
          )}
          <h4 className="mb-2 text-body-lg font-semibold text-primary">{title}</h4>
          <div className="text-body-md text-on-surface-variant">{children}</div>
          {actions && <div className="mt-4 flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </div>
    </div>
  );
}
