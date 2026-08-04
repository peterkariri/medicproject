import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { HealthBand } from '@/lib/types';
import { Icon, type IconName } from './Icon';

/**
 * Status pills. "At Risk" uses a soft orange on dark orange pairing that
 * clears WCAG 2.2 AA contrast in both themes.
 */

export type ChipTone = 'neutral' | 'success' | 'risk' | 'error' | 'info' | 'primary';

const TONES: Record<ChipTone, string> = {
  neutral: 'bg-surface-container-high text-on-surface-variant border-outline-variant/20',
  success: 'bg-secondary-container/30 text-on-secondary-container border-secondary/20',
  risk: 'bg-risk-container text-on-risk-container border-risk/30',
  error: 'bg-error-container text-on-error-container border-error/20',
  info: 'bg-tertiary-fixed text-on-tertiary-fixed border-tertiary-fixed-dim/40',
  primary: 'bg-primary-container/10 text-primary border-primary/20',
};

export interface ChipProps {
  children: ReactNode;
  tone?: ChipTone;
  icon?: IconName;
  uppercase?: boolean;
  className?: string;
}

export function Chip({ children, tone = 'neutral', icon, uppercase, className }: ChipProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-label-sm font-semibold',
        uppercase && 'text-[10px] uppercase tracking-wider',
        TONES[tone],
        className,
      )}
    >
      {icon && <Icon name={icon} size={14} />}
      {children}
    </span>
  );
}

export const bandTone = (band: HealthBand): ChipTone =>
  band === 'healthy' ? 'success' : band === 'steady' ? 'info' : 'risk';

/** Health band chip — the single component every screen uses for triage state. */
export function HealthChip({
  band,
  label,
  className,
}: {
  band: HealthBand;
  label?: string;
  className?: string;
}) {
  return (
    <Chip tone={bandTone(band)} uppercase className={className}>
      {label ?? (band === 'healthy' ? 'Healthy' : band === 'steady' ? 'Steady' : 'At Risk')}
    </Chip>
  );
}
