import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';

/**
 * Deterministic initials avatar.
 *
 * The mockups used stock portrait URLs from a third-party CDN. Shipping those
 * into a medical product would mean broken images the day the CDN rotates, so
 * identity is rendered locally instead: initials over a tonal background
 * derived from a hash of the person's id. Same input, same colour, every time.
 */

const TONES = [
  { bg: 'rgb(var(--primary-fixed))', fg: 'rgb(var(--on-primary-fixed))' },
  { bg: 'rgb(var(--secondary-fixed))', fg: 'rgb(var(--on-secondary-fixed))' },
  { bg: 'rgb(var(--tertiary-fixed))', fg: 'rgb(var(--on-tertiary-fixed))' },
  { bg: 'rgb(var(--surface-container-highest))', fg: 'rgb(var(--on-surface-variant))' },
  { bg: 'rgb(var(--primary-fixed-dim))', fg: 'rgb(var(--on-primary-fixed))' },
  { bg: 'rgb(var(--tertiary-fixed-dim))', fg: 'rgb(var(--on-tertiary-fixed))' },
];

function toneFor(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return TONES[hash % TONES.length]!;
}

const SIZES = {
  xs: 'w-6 h-6 text-[9px]',
  sm: 'w-8 h-8 text-[11px]',
  md: 'w-10 h-10 text-[13px]',
  lg: 'w-12 h-12 text-[15px]',
  xl: 'w-16 h-16 text-[20px]',
  '2xl': 'w-20 h-20 text-[26px]',
  '3xl': 'w-24 h-24 text-[30px]',
} as const;

export interface AvatarProps {
  name: string;
  id?: string;
  size?: keyof typeof SIZES;
  className?: string;
  ring?: boolean;
  /**
   * Corner shape, as a `rounded-*` utility. Defaults to a circle.
   *
   * It is a prop rather than something callers pass through `className`
   * because `cn` is a plain joiner, not tailwind-merge — two competing
   * `rounded-*` classes would both be emitted and the winner would depend on
   * their order in the generated stylesheet.
   */
  shape?: string;
}

export function Avatar({
  name,
  id,
  size = 'md',
  className,
  ring,
  shape = 'rounded-full',
}: AvatarProps) {
  const tone = toneFor(id ?? name);
  return (
    <span
      className={cn(
        'inline-flex select-none items-center justify-center font-semibold tracking-tight',
        shape,
        SIZES[size],
        ring && 'ring-2 ring-surface',
        className,
      )}
      style={{ backgroundColor: tone.bg, color: tone.fg }}
      title={name}
      role="img"
      aria-label={name}
    >
      {initials(name)}
    </span>
  );
}

interface AvatarGroupProps {
  people: { id: string; name: string }[];
  size?: keyof typeof SIZES;
  max?: number;
  extra?: number;
  className?: string;
}

export function AvatarGroup({ people, size = 'sm', max = 3, extra = 0, className }: AvatarGroupProps) {
  const shown = people.slice(0, max);
  const overflow = Math.max(0, people.length - max) + extra;

  return (
    <div className={cn('flex -space-x-2', className)}>
      {shown.map((p) => (
        <Avatar key={p.id} id={p.id} name={p.name} size={size} ring />
      ))}
      {overflow > 0 && (
        <span
          className={cn(
            'inline-flex items-center justify-center rounded-full bg-surface-container-high font-medium text-on-surface-variant ring-2 ring-surface',
            SIZES[size],
          )}
        >
          +{overflow}
        </span>
      )}
    </div>
  );
}
