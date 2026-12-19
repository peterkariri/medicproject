import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from './Icon';

/**
 * KPI tile shared by the coordinator, institution and admin consoles: a
 * label, a number and a line of context on a flat panel. The icon is kept as
 * a prop for callers but no longer drawn — an icon in a box beside every
 * number was decoration, not information.
 */

export type StatTone = 'neutral' | 'success' | 'info' | 'error';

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
  icon: _icon,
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
        'surface-1 relative flex flex-col rounded-xl p-5',
        emphasis && 'border-error/20 ring-1 ring-error/10',
        className,
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <span
          className={cn(
            'text-label-md',
            tone === 'error' ? 'font-bold text-error' : 'text-on-surface-variant',
          )}
        >
          {label}
        </span>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span
            className={cn(
              'block font-display text-[34px] font-semibold leading-none tracking-tight',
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

      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
