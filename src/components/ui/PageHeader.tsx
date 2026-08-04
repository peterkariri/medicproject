import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Consistent page title block: display heading, supporting copy, right actions. */
export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  className,
  size = 'display',
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: ReactNode;
  className?: string;
  size?: 'display' | 'headline';
}) {
  return (
    <header
      className={cn(
        'flex flex-col justify-between gap-4 md:flex-row md:items-end',
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow && <div className="mb-2 flex flex-wrap items-center gap-2">{eyebrow}</div>}
        <h1
          className={cn(
            'text-primary',
            size === 'display'
              ? 'text-headline-lg md:text-display-lg'
              : 'text-headline-lg-mobile md:text-headline-lg',
          )}
        >
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-2xl text-body-md text-on-surface-variant md:text-body-lg">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}
