import { cn } from '@/lib/cn';
import { Reveal } from './Reveal';

interface Stat {
  value: string;
  label: string;
}

/**
 * The platform's headline numbers as waypoints along a winding road instead
 * of a flat number grid. The SVG path stretches edge-to-edge with
 * preserveAspectRatio="none", so its four waypoints land at fixed x/y
 * *fractions* of the container — the matching vertical offset on each stat
 * card (alternating up/down) is expressed the same way, in plain Tailwind
 * translate classes, so the two stay visually locked together at any width
 * without runtime path-length math.
 */
export function StatsRoad({ stats }: { stats: [Stat, Stat, Stat, Stat] }) {
  return (
    <div className="relative mx-auto w-[99%] max-w-none px-gutter md:px-container-margin">
      <div className="relative">
        <svg
          viewBox="0 0 1200 220"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full text-outline-variant/60"
          aria-hidden
        >
          <path
            d="M0,110 C75,150 100,170 150,170 C260,170 340,50 450,50 C560,50 640,170 750,170 C860,170 940,50 1050,50 C1110,50 1150,80 1200,110"
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
            strokeDasharray="2 14"
            strokeLinecap="round"
          />
        </svg>

        <ul className="relative grid grid-cols-2 gap-y-14 py-10 sm:grid-cols-4 sm:py-16">
          {stats.map((stat, index) => (
            <Reveal key={stat.label} delay={index * 90}>
              <li
                className={cn(
                  'flex flex-col items-center text-center',
                  index % 2 === 0 ? 'sm:translate-y-16' : 'sm:-translate-y-4',
                )}
              >
                <span
                  aria-hidden
                  className="flex h-4 w-4 items-center justify-center rounded-full border-4 border-surface bg-primary shadow-ambient"
                />
                <div className="mt-3 rounded-2xl border border-outline-variant/30 bg-surface px-5 py-4 shadow-ambient">
                  <p className="font-display text-[28px] font-bold leading-none text-primary md:text-[32px]">
                    {stat.value}
                  </p>
                  <p className="mx-auto mt-2 max-w-[9rem] text-label-sm text-on-surface-variant">
                    {stat.label}
                  </p>
                </div>
              </li>
            </Reveal>
          ))}
        </ul>
      </div>
    </div>
  );
}
