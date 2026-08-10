import type { ElementType, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from './Icon';

/**
 * Surface 1 (soft slate card) and Surface 2 (frosted glass) containers.
 * Primary cards use the large `rounded-3xl` radius from the design system.
 */

export interface CardProps {
  children: ReactNode;
  /** `surface` = Surface 1 slate card, `glass` = Surface 2 frosted panel. */
  tone?: 'surface' | 'glass' | 'plain';
  className?: string;
  as?: ElementType;
  interactive?: boolean;
}

export function Card({ children, tone = 'surface', className, as, interactive }: CardProps) {
  const Tag = (as ?? 'div') as ElementType;
  return (
    <Tag
      className={cn(
        'rounded-3xl p-6',
        tone === 'surface' && 'surface-1 shadow-sm',
        tone === 'glass' && 'glass-panel shadow-sm',
        tone === 'plain' && 'bg-surface-container-lowest border border-outline-variant/40',
        interactive && 'lift cursor-pointer hover:border-primary/30 hover:shadow-md',
        className,
      )}
    >
      {children}
    </Tag>
  );
}

interface CardHeaderProps {
  title: ReactNode;
  icon?: IconName;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
  /** Renders the title at `headline-md`; use `sm` for the compact panels. */
  size?: 'md' | 'sm';
}

export function CardHeader({
  title,
  icon,
  subtitle,
  action,
  className,
  size = 'md',
}: CardHeaderProps) {
  return (
    <div className={cn('mb-6 flex items-start justify-between gap-4', className)}>
      <div className="min-w-0">
        <h3
          className={cn(
            'flex items-center gap-2 text-primary',
            size === 'md' ? 'text-headline-md' : 'text-body-lg font-semibold',
          )}
        >
          {icon && (
            <Icon
              name={icon}
              className="shrink-0 text-outline"
              size={size === 'md' ? 24 : 20}
            />
          )}
          {/* Wraps rather than truncates: card titles are short, and clipping
              "Career Roadmap" to "Career Road…" in a narrow column reads as a
              bug. Two lines is the ceiling. */}
          <span className="line-clamp-2 min-w-0">{title}</span>
        </h3>
        {subtitle && <p className="mt-1 text-label-sm text-on-surface-variant">{subtitle}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}

/** Section heading used above bento groups on the research and network pages. */
export function SectionHeading({
  title,
  icon,
  iconClassName,
  action,
}: {
  title: string;
  icon?: IconName;
  iconClassName?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <h3 className="flex items-center gap-2 text-headline-md text-primary">
        {icon && <Icon name={icon} className={cn('text-secondary', iconClassName)} />}
        {title}
      </h3>
      {action}
    </div>
  );
}
