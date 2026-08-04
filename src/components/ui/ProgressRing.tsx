import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { bandColorVar, bandFor } from '@/lib/health';

/**
 * Multi-layered SVG progress ring.
 *
 * The outer ring colours dynamically from the score band — green above 80,
 * blue 43–80, orange below — which is what makes triage readable at a glance
 * across the dashboards.
 */

export interface ProgressRingProps {
  /** 0–100. */
  value: number;
  size?: number;
  strokeWidth?: number;
  /** Override the automatic band colour. */
  color?: string;
  trackColor?: string;
  className?: string;
  children?: ReactNode;
  label?: string;
}

export function ProgressRing({
  value,
  size = 64,
  strokeWidth = 6,
  color,
  trackColor = 'rgb(var(--surface-container-highest))',
  className,
  children,
  label,
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = 50 - strokeWidth / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);
  const stroke = color ?? bandColorVar(bandFor(clamped));

  return (
    <div
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? `${Math.round(clamped)} percent`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 1s ease-in-out' }}
        />
      </svg>
      {children && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
          {children}
        </div>
      )}
    </div>
  );
}

export interface ProgressBarProps {
  value: number;
  className?: string;
  barClassName?: string;
  /** Inline colour, used when the bar must follow a health band. */
  color?: string;
  height?: 'sm' | 'md';
  label?: string;
}

export function ProgressBar({
  value,
  className,
  barClassName,
  color,
  height = 'sm',
  label,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn(
        'w-full overflow-hidden rounded-full bg-surface-container-highest',
        height === 'sm' ? 'h-1.5' : 'h-2',
        className,
      )}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-700', barClassName)}
        style={{ width: `${clamped}%`, backgroundColor: color }}
      />
    </div>
  );
}
