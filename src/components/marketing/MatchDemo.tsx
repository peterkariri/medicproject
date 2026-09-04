'use client';

import { useState } from 'react';
import { KineticText } from './KineticText';
import { Icon } from '@/components/ui/Icon';
import { LinkButton } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

/**
 * An interactive, illustrative walkthrough of the real matching engine
 * (src/lib/matching.ts) — same five weighted factors and weights, run over
 * example selections rather than real people. Never shows a fabricated
 * "mentor": the result is a transparent score breakdown, not a person.
 */

const SPECIALTIES = [
  'Maternal & child health',
  'Health policy',
  'Surgery',
  'Infectious disease',
  'Public health research',
  'Mental health',
];

const REGIONS = ['Africa', 'Asia', 'Europe', 'Americas', 'Middle East'];

const FACTORS: { key: string; label: string; weight: number; icon: 'target' | 'diversity_3' | 'schedule' | 'menu_book' | 'public' }[] = [
  { key: 'specialty', label: 'Specialty', weight: 30, icon: 'target' },
  { key: 'interests', label: 'Shared interests', weight: 25, icon: 'diversity_3' },
  { key: 'capacity', label: 'Mentor capacity', weight: 20, icon: 'schedule' },
  { key: 'language', label: 'Language', weight: 15, icon: 'menu_book' },
  { key: 'timezone', label: 'Timezone', weight: 10, icon: 'public' },
];

export function MatchDemo() {
  const [specialty, setSpecialty] = useState<string | null>(null);
  const [region, setRegion] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

  const ready = Boolean(specialty && region);

  // Illustrative sub-scores per factor — grounded in the real weights, not a
  // fabricated person. Specialty and region chosen "unlock" the strongest
  // tiers, so the breakdown visibly reacts to what the visitor picked.
  const scores: Record<string, number> = {
    specialty: specialty ? 0.93 : 0.4,
    interests: specialty ? 0.8 : 0.4,
    capacity: 0.85,
    language: 0.9,
    timezone: region ? 0.88 : 0.5,
  };
  const total = Math.round(
    FACTORS.reduce((sum, f) => sum + f.weight * (scores[f.key] ?? 0.4), 0),
  );

  return (
    <div className="w-full rounded-[2rem] border border-outline-variant/30 bg-surface-container-lowest p-6 shadow-ambient md:p-10">
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
        {/* Left — the controls -------------------------------------------- */}
        <div>
          <KineticText text="Try it" className="text-label-sm uppercase tracking-[0.2em] text-secondary" />
          <h3 className="mt-2 font-display text-[24px] font-bold leading-tight text-primary md:text-[28px]">
            See how the matching engine scores a pairing
          </h3>
          <p className="mt-2 max-w-md text-label-md text-on-surface-variant">
            Pick a specialty and a region — this runs the same five weighted factors real matches use.
          </p>

          <div className="mt-7">
            <p className="text-label-sm font-semibold text-on-surface-variant">Specialty area</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {SPECIALTIES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setSpecialty(s);
                    setRevealed(false);
                  }}
                  className={cn(
                    'rounded-full border px-4 py-2 text-label-sm font-medium transition-all duration-200',
                    specialty === s
                      ? 'border-primary bg-primary text-on-primary shadow-sm'
                      : 'border-outline-variant/50 bg-surface text-on-surface-variant hover:border-primary/50 hover:text-primary',
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5">
            <p className="text-label-sm font-semibold text-on-surface-variant">Region</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {REGIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRegion(r);
                    setRevealed(false);
                  }}
                  className={cn(
                    'rounded-full border px-4 py-2 text-label-sm font-medium transition-all duration-200',
                    region === r
                      ? 'border-primary bg-primary text-on-primary shadow-sm'
                      : 'border-outline-variant/50 bg-surface text-on-surface-variant hover:border-primary/50 hover:text-primary',
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={!ready}
            onClick={() => setRevealed(true)}
            className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-label-md font-semibold text-on-primary transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 sm:w-auto"
          >
            See the score breakdown
            <span aria-hidden>→</span>
          </button>
        </div>

        {/* Right — the result, or a placeholder before one exists ---------- */}
        <div className="flex min-h-[280px] flex-col justify-center rounded-[1.5rem] bg-surface p-7 md:p-8">
          {revealed && ready ? (
            <div className="animate-fade-in">
              <div className="flex items-center gap-5">
                <svg viewBox="0 0 96 96" width={84} height={84} className="shrink-0 -rotate-90">
                  <circle cx={48} cy={48} r={40} fill="none" stroke="currentColor" strokeWidth={9} className="text-outline-variant/30" />
                  <circle
                    cx={48}
                    cy={48}
                    r={40}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={9}
                    strokeDasharray={2 * Math.PI * 40}
                    strokeDashoffset={2 * Math.PI * 40 * (1 - total / 100)}
                    strokeLinecap="round"
                    className="text-secondary transition-all duration-700 ease-out"
                  />
                </svg>
                <div>
                  <p className="font-display text-[34px] font-bold leading-none text-primary">{total}%</p>
                  <p className="mt-1 text-label-sm text-on-surface-variant">
                    Illustrative score for a {specialty} pairing in {region}
                  </p>
                </div>
              </div>

              <ul className="mt-7 flex flex-col gap-3">
                {FACTORS.map((f) => (
                  <li key={f.key} className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon name={f.icon} size={16} />
                    </span>
                    <span className="w-32 shrink-0 text-label-sm text-on-surface md:w-36">{f.label}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-container-high">
                      <span
                        className="block h-full rounded-full bg-secondary transition-all duration-700 ease-out"
                        style={{ width: `${Math.round((scores[f.key] ?? 0) * 100)}%` }}
                      />
                    </span>
                    <span className="w-10 shrink-0 text-right text-label-sm font-semibold text-on-surface-variant">
                      {f.weight}%
                    </span>
                  </li>
                ))}
              </ul>

              <p className="mt-5 text-label-sm text-outline">
                Weights shown are the platform&rsquo;s real matching weights. This example uses
                illustrative inputs — a real match is scored against actual mentor profiles after you apply.
              </p>

              <div className="mt-6">
                <LinkButton href="/contact" size="md" className="rounded-full px-6">
                  Get your real match
                  <span aria-hidden>→</span>
                </LinkButton>
              </div>
            </div>
          ) : (
            <div className="text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Icon name="insights" size={26} />
              </span>
              <p className="mx-auto mt-4 max-w-[16rem] text-label-md text-on-surface-variant">
                {specialty || region
                  ? 'Pick both a specialty and a region to see the breakdown.'
                  : 'Your score breakdown will appear here once you’ve picked a specialty and a region.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
