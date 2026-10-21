'use client';

import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { LinkButton } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

/**
 * An interactive, illustrative walkthrough of the real matching engine
 * (src/lib/matching.ts) — its factors and weights, passed in from the
 * server, run over example selections rather than real people. Never shows a
 * fabricated "mentor": the result is a transparent score breakdown.
 *
 * It used to hard-code its own weights (30/25/20/15/10, time zone included)
 * under a line saying they were the platform's real ones, and asked for a
 * region — while the engine gives location no weight at all. It now reads the
 * weights the engine runs, and asks for a working language, which counts.
 */

const SPECIALTIES = [
  'Maternal & child health',
  'Health policy',
  'Surgery',
  'Infectious disease',
  'Public health research',
  'Mental health',
];

const LANGUAGES = ['English', 'French', 'Spanish', 'Portuguese', 'Arabic'];

const FACTOR_META: Record<string, { label: string; icon: 'target' | 'diversity_3' | 'schedule' | 'menu_book' | 'public' }> = {
  specialty: { label: 'Specialty', icon: 'target' },
  interests: { label: 'Shared interests', icon: 'diversity_3' },
  capacity: { label: 'Mentor capacity', icon: 'schedule' },
  language: { label: 'Shared language', icon: 'menu_book' },
  timezone: { label: 'Time zone', icon: 'public' },
};

export function MatchDemo({ weights }: { weights: Record<string, number> }) {
  const [specialty, setSpecialty] = useState<string | null>(null);
  const [language, setLanguage] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

  const ready = Boolean(specialty && language);

  // Only the factors the engine actually weighs; one worth nothing isn't shown.
  const factors = Object.entries(weights)
    .filter(([key, weight]) => weight > 0 && FACTOR_META[key])
    .map(([key, weight]) => ({ key, weight, ...FACTOR_META[key]! }));

  // Illustrative sub-scores per factor — grounded in the real weights, not a
  // fabricated person. The specialty and language chosen "unlock" the
  // strongest tiers, so the breakdown visibly reacts to what was picked.
  const scores: Record<string, number> = {
    specialty: specialty ? 0.93 : 0.4,
    interests: specialty ? 0.8 : 0.4,
    capacity: 0.85,
    language: language ? 0.95 : 0.5,
  };
  const total = Math.round(factors.reduce((sum, f) => sum + f.weight * (scores[f.key] ?? 0.4), 0));

  return (
    <div className="w-full rounded-[2rem] border border-outline-variant/30 bg-surface-container-lowest p-6 shadow-ambient md:p-10">
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
        {/* Left — the controls -------------------------------------------- */}
        <div>
          <h3 className="font-display text-[24px] font-bold leading-tight text-primary md:text-[28px]">
            See how the matching engine scores a pairing
          </h3>
          <p className="mt-2 max-w-md text-label-md text-on-surface-variant">
            Pick a focus area and a working language — this runs the same weighted factors real matches use.
          </p>

          <div className="mt-7">
            <p className="text-label-sm font-semibold text-on-surface-variant">Focus area</p>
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
            <p className="text-label-sm font-semibold text-on-surface-variant">Working language</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {LANGUAGES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setLanguage(r);
                    setRevealed(false);
                  }}
                  className={cn(
                    'rounded-full border px-4 py-2 text-label-sm font-medium transition-all duration-200',
                    language === r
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
                    Illustrative score for a {specialty} pairing working in {language}
                  </p>
                </div>
              </div>

              <ul className="mt-7 flex flex-col gap-3">
                {factors.map((f) => (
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
                  How to apply
                </LinkButton>
              </div>
            </div>
          ) : (
            <div className="text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Icon name="insights" size={26} />
              </span>
              <p className="mx-auto mt-4 max-w-[16rem] text-label-md text-on-surface-variant">
                {specialty || language
                  ? 'Pick both a focus area and a language to see the breakdown.'
                  : 'Your score breakdown will appear here once you’ve picked a focus area and a language.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
