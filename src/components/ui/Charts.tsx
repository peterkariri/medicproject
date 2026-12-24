import { cn } from '@/lib/cn';
import type { SeriesPoint } from '@/lib/types';

/**
 * Lightweight SVG charts.
 *
 * The design system asks for thin 1.5pt strokes with soft gradient area fills,
 * which is a handful of path maths — cheaper and sharper than shipping a chart
 * library, and it inherits the theme tokens for free in both colour schemes.
 */

const uid = (prefix: string, seed: string) =>
  `${prefix}-${seed.replace(/[^a-z0-9]/gi, '').slice(0, 12) || 'x'}`;

interface AreaChartProps {
  data: SeriesPoint[];
  className?: string;
  height?: number;
  /** CSS colour for the stroke and the top of the gradient. */
  color?: string;
  valueFormatter?: (value: number) => string;
  showAxis?: boolean;
  ariaLabel: string;
}

export function AreaChart({
  data,
  className,
  height = 180,
  color = 'rgb(var(--secondary))',
  valueFormatter = (v) => String(v),
  showAxis = true,
  ariaLabel,
}: AreaChartProps) {
  if (data.length < 2) return null;

  const values = data.map((d) => d.value);
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const pad = span * 0.15;
  const top = max + pad;
  const bottom = Math.max(0, min - pad);
  const range = top - bottom || 1;

  const points = data.map((d, i) => ({
    x: (i / (data.length - 1)) * 100,
    y: 100 - ((d.value - bottom) / range) * 100,
  }));

  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  const area = `${line} L100,100 L0,100 Z`;
  const gradientId = uid('area', ariaLabel);
  const last = points[points.length - 1]!;

  return (
    <figure className={cn('flex w-full flex-col', className)} aria-label={ariaLabel}>
      <div className="relative flex-1" style={{ height }}>
        {showAxis && (
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-px w-full bg-outline-variant/20" />
            ))}
          </div>
        )}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="h-full w-full overflow-visible"
          aria-hidden
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={area} fill={`url(#${gradientId})`} />
          <path
            d={line}
            fill="none"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          <circle cx={last.x} cy={last.y} r={3} fill={color} vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      {showAxis && (
        <div className="mt-2 flex justify-between text-[10px] text-on-surface-variant">
          {data.map((d) => (
            <span key={d.label}>{d.label}</span>
          ))}
        </div>
      )}
      <figcaption className="sr-only">
        {data.map((d) => `${d.label}: ${valueFormatter(d.value)}`).join(', ')}
      </figcaption>
    </figure>
  );
}

interface BarChartProps {
  data: SeriesPoint[];
  className?: string;
  height?: number;
  primaryLabel: string;
  secondaryLabel?: string;
  valueFormatter?: (value: number) => string;
  ariaLabel: string;
}

/** Grouped two-series column chart used by the coordinator engagement panel. */
export function BarChart({
  data,
  className,
  height = 190,
  primaryLabel,
  secondaryLabel,
  valueFormatter = (v) => String(v),
  ariaLabel,
}: BarChartProps) {
  const max = Math.max(...data.flatMap((d) => [d.value, d.secondary ?? 0])) || 1;

  return (
    <figure className={cn('flex w-full flex-col', className)} aria-label={ariaLabel}>
      <div className="relative flex items-end gap-2" style={{ height }}>
        <div className="pointer-events-none absolute inset-x-0 inset-y-0 flex flex-col justify-between pb-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-px w-full bg-outline-variant/20" />
          ))}
        </div>
        {data.map((d) => (
          <div key={d.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <div className="flex h-full w-full items-end justify-center gap-1">
              <div
                className="w-1/3 rounded-t-sm bg-primary transition-[height] duration-700"
                style={{ height: `${(d.value / max) * 100}%` }}
                title={`${primaryLabel} — ${d.label}: ${valueFormatter(d.value)}`}
              />
              {d.secondary !== undefined && (
                <div
                  className="w-1/3 rounded-t-sm bg-secondary-fixed-dim transition-[height] duration-700"
                  style={{ height: `${(d.secondary / max) * 100}%` }}
                  title={`${secondaryLabel} — ${d.label}: ${valueFormatter(d.secondary)}`}
                />
              )}
            </div>
            <span className="text-[10px] text-on-surface-variant">{d.label}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-center gap-4 text-[11px] text-on-surface-variant">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-primary" aria-hidden />
          {primaryLabel}
        </span>
        {secondaryLabel && (
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-secondary-fixed-dim" aria-hidden />
            {secondaryLabel}
          </span>
        )}
      </div>
      <figcaption className="sr-only">
        {data
          .map(
            (d) =>
              `${d.label}: ${primaryLabel} ${valueFormatter(d.value)}${
                d.secondary !== undefined ? `, ${secondaryLabel} ${valueFormatter(d.secondary)}` : ''
              }`,
          )
          .join('. ')}
      </figcaption>
    </figure>
  );
}

export interface DistributionRow {
  label: string;
  value: number;
  tone: 'primary' | 'info' | 'secondary' | 'outline' | 'error';
  highNeed?: boolean;
}

const DIST_TONES: Record<DistributionRow['tone'], string> = {
  primary: 'bg-primary',
  info: 'bg-info',
  secondary: 'bg-secondary',
  outline: 'bg-outline-variant',
  error: 'bg-error',
};

/** Labelled horizontal bars — specialty distribution / capacity breakdowns. */
export function DistributionBars({
  rows,
  className,
  suffix = '%',
}: {
  rows: DistributionRow[];
  className?: string;
  suffix?: string;
}) {
  return (
    <ul className={cn('flex flex-col gap-4', className)}>
      {rows.map((row) => (
        <li key={row.label}>
          <div className="mb-1 flex justify-between text-label-sm">
            <span className={cn('font-medium', row.highNeed ? 'text-error' : 'text-primary')}>
              {row.label}
              {row.highNeed && ' (High Need)'}
            </span>
            <span className="text-on-surface-variant">
              {row.value}
              {suffix}
            </span>
          </div>
          <div
            className={cn(
              'h-2 w-full overflow-hidden rounded-full',
              row.highNeed ? 'bg-error-container' : 'bg-surface-container',
            )}
            role="progressbar"
            aria-valuenow={row.value}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={row.label}
          >
            <div
              className={cn('h-full rounded-full transition-[width] duration-700', DIST_TONES[row.tone])}
              style={{ width: `${row.value}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Compact inline trend line for stat tiles. */
export function Sparkline({
  data,
  color = 'rgb(var(--secondary))',
  className,
  ariaLabel,
}: {
  data: number[];
  color?: string;
  className?: string;
  ariaLabel: string;
}) {
  if (data.length < 2) return null;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const path = data
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${(i / (data.length - 1)) * 100},${100 - ((v - min) / range) * 100}`)
    .join(' ');

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className={cn('h-8 w-full', className)}
      role="img"
      aria-label={ariaLabel}
    >
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export interface DonutSlice {
  label: string;
  value: number;
  /** A theme colour token, e.g. `primary`, `secondary`, `outline-variant`. */
  tone: 'primary' | 'secondary' | 'info' | 'outline-variant' | 'error' | 'risk';
}

/**
 * A ring split into a few states (done / open / locked; held / missed). Slices
 * are separated by a surface-coloured gap, every slice is named with its count
 * in the legend beside it, and hovering a slice names it — colour is never the
 * only way to tell them apart.
 */
export function DonutChart({
  slices,
  center,
  centerCaption,
  ariaLabel,
  size = 148,
  className,
}: {
  slices: DonutSlice[];
  center: string;
  centerCaption?: string;
  ariaLabel: string;
  size?: number;
  className?: string;
}) {
  const total = slices.reduce((t, s) => t + s.value, 0);
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const gap = slices.filter((s) => s.value > 0).length > 1 ? 1.6 : 0;
  let offset = 0;

  return (
    <figure className={cn('flex flex-wrap items-center gap-6', className)} aria-label={ariaLabel}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={radius} fill="none" strokeWidth="12" className="stroke-surface-container" />
          {total > 0 &&
            slices.map((s) => {
              if (s.value <= 0) return null;
              const length = (s.value / total) * circumference;
              const dash = Math.max(0, length - gap);
              const el = (
                <circle
                  key={s.label}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  strokeWidth="12"
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-offset}
                  style={{ stroke: `rgb(var(--${s.tone}))` }}
                  className="transition-[stroke-width] hover:[stroke-width:14]"
                >
                  <title>{`${s.label}: ${s.value} (${Math.round((s.value / total) * 100)}%)`}</title>
                </circle>
              );
              offset += length;
              return el;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-headline-md font-semibold text-primary">{center}</span>
          {centerCaption && <span className="text-[11px] text-on-surface-variant">{centerCaption}</span>}
        </div>
      </div>
      <ul className="flex min-w-[9rem] flex-col gap-2 text-label-sm">
        {slices.map((s) => (
          <li key={s.label} className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: `rgb(var(--${s.tone}))` }} aria-hidden />
            <span className="text-on-surface-variant">{s.label}</span>
            <span className="ml-auto pl-3 font-semibold tabular-nums text-on-surface">{s.value}</span>
          </li>
        ))}
      </ul>
      <figcaption className="sr-only">
        {slices.map((s) => `${s.label}: ${s.value}`).join(', ')} of {total}
      </figcaption>
    </figure>
  );
}

export interface HBarRow {
  label: string;
  value: number;
  /** Shown at the end of the bar instead of the raw value. */
  display?: string;
  /** Second, stacked part of the bar (e.g. missed after held). */
  secondary?: number;
}

/**
 * Horizontal bars with the name on the left and the value at the end — for a
 * list of mentors, whose names would never fit under vertical columns. With
 * `secondary`, each bar is two stacked parts (first part `primary`, then
 * `error`), separated by a 2px gap.
 */
export function HBarChart({
  rows,
  max,
  ariaLabel,
  primaryLabel,
  secondaryLabel,
  className,
}: {
  rows: HBarRow[];
  /** Scale end; defaults to the largest total. */
  max?: number;
  ariaLabel: string;
  primaryLabel: string;
  secondaryLabel?: string;
  className?: string;
}) {
  const top = max ?? (Math.max(...rows.map((r) => r.value + (r.secondary ?? 0))) || 1);
  return (
    <figure className={cn('flex flex-col gap-3', className)} aria-label={ariaLabel}>
      {secondaryLabel && (
        <div className="flex gap-4 text-[11px] text-on-surface-variant">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-primary" aria-hidden />
            {primaryLabel}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-error" aria-hidden />
            {secondaryLabel}
          </span>
        </div>
      )}
      <ul className="flex flex-col gap-2.5">
        {rows.map((r) => {
          const a = (r.value / top) * 100;
          const b = ((r.secondary ?? 0) / top) * 100;
          return (
            <li
              key={r.label}
              className="grid grid-cols-[minmax(0,38%)_minmax(5rem,1fr)_auto] items-center gap-3 text-label-sm"
              title={`${r.label} — ${primaryLabel}: ${r.display ?? r.value}${
                r.secondary !== undefined ? `, ${secondaryLabel}: ${r.secondary}` : ''
              }`}
            >
              <span className="truncate text-on-surface">{r.label}</span>
              <span className="flex h-3 items-center gap-[2px] rounded-full bg-surface-container">
                {a > 0 && (
                  <span
                    className="h-full rounded-full bg-primary transition-[width] duration-700"
                    style={{ width: `${a}%` }}
                  />
                )}
                {b > 0 && (
                  <span
                    className="h-full rounded-full bg-error transition-[width] duration-700"
                    style={{ width: `${b}%` }}
                  />
                )}
              </span>
              <span className="min-w-[3rem] text-right font-semibold tabular-nums text-on-surface">
                {r.display ?? r.value}
                {r.secondary !== undefined && (
                  <span className="font-normal text-on-surface-variant"> / {r.secondary}</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <figcaption className="sr-only">
        {rows
          .map((r) => `${r.label}: ${primaryLabel} ${r.display ?? r.value}${r.secondary !== undefined ? `, ${secondaryLabel} ${r.secondary}` : ''}`)
          .join('. ')}
      </figcaption>
    </figure>
  );
}
