import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from './Icon';

/**
 * KPI tile shared by the coordinator, institution and admin consoles.
 * A decorative tinted blur sits behind the content, per the bento treatment.
 */

export type StatTone = 'neutral' | 'success' | 'info' | 'error';

const GLOW: Record<StatTone, string> = {
  neutral: 'bg-primary-fixed/30',
  success: 'bg-secondary-container/25',
  info: 'bg-tertiary-fixed/40',
  error: 'bg-error-container/50',
};

/**
 * A note on the `-fixed` palette.
 *
 * `on-*-fixed` and `on-*-fixed-variant` are *fixed* dark inks: they do not flip
 * with the theme. They are only legible on a *fully opaque* `*-fixed`
 * background, which stays light in both themes. Put them on a translucent one
 * — `bg-primary-fixed/20` and friends — and in dark mode the background
 * composites down toward the dark surface underneath while the ink stays dark,
 * which measured at 1.1:1 here. Anything drawn on a translucent surface uses an
 * adaptive token instead.
 */
const ICON_CHIP: Record<StatTone, string> = {
  neutral: 'bg-surface-container-high text-on-surface-variant',
  success: 'bg-secondary-container/30 text-secondary',
  info: 'bg-tertiary-fixed/60 text-on-surface-variant',
  error: 'bg-error-container text-error',
};

interface StatTileProps {
  label: string;
  value: ReactNode;
  icon?: IconName;
  tone?: StatTone;
  /** Small pill under the value, e.g. "+12% this month". */
  trend?: { text: string; icon?: IconName };
  caption?: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
  emphasis?: boolean;
}

export function StatTile({
  label,
  value,
  icon,
  tone = 'neutral',
  trend,
  caption,
  children,
  action,
  className,
  emphasis,
}: StatTileProps) {
  return (
    <div
      className={cn(
        'surface-1 relative flex flex-col overflow-hidden rounded-3xl p-6 transition-shadow hover:shadow-ambient',
        emphasis && 'border-error/20 ring-1 ring-error/10',
        className,
      )}
    >
      <div
        className={cn('pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full blur-2xl', GLOW[tone])}
        aria-hidden
      />
      <div className="relative z-10 mb-4 flex items-start justify-between gap-3">
        <span
          className={cn(
            'text-label-md uppercase tracking-wider',
            tone === 'error' ? 'font-bold text-error' : 'text-on-surface-variant',
          )}
        >
          {label}
        </span>
        {icon && (
          <span className={cn('flex h-9 w-9 items-center justify-center rounded-lg', ICON_CHIP[tone])}>
            <Icon name={icon} size={20} filled={tone === 'error'} />
          </span>
        )}
      </div>

      <div className="relative z-10 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span
            className={cn(
              'block text-display-lg leading-none',
              tone === 'error' ? 'text-on-error-container' : 'text-primary',
            )}
          >
            {value}
          </span>
          {caption && (
            <p className={cn('mt-2 text-label-sm', tone === 'error' ? 'text-error' : 'text-on-surface-variant')}>
              {caption}
            </p>
          )}
          {trend && (
            <span
              className={cn(
                'mt-2 inline-flex w-fit items-center gap-1 rounded-md px-2 py-1 text-label-sm',
                tone === 'success' && 'bg-secondary-container/20 text-on-secondary-container',
                tone === 'info' && 'bg-tertiary-fixed/30 text-on-surface-variant',
                tone === 'neutral' && 'bg-surface-container-high text-on-surface-variant',
                tone === 'error' && 'bg-error-container text-on-error-container',
              )}
            >
              <Icon name={trend.icon ?? 'trending_up'} size={14} />
              {trend.text}
            </span>
          )}
        </div>
        {action}
      </div>

      {children && <div className="relative z-10 mt-4">{children}</div>}
    </div>
  );
}
