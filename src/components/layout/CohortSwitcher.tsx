'use client';

import { useRouter } from 'next/navigation';
import { ALL_COHORTS, COHORT_COOKIE, UNTAGGED } from '@/lib/cohort-values';

export interface CohortSwitch {
  /** Every cohort label, newest first. */
  labels: string[];
  /** The current cohort's label, if one is set. */
  current: string | null;
  /** What is shown now: a label, ALL_COHORTS or UNTAGGED. */
  value: string;
  /** Whether anyone is still untagged — only then is that option offered. */
  hasUntagged: boolean;
}

/**
 * Which cohort year the consoles show. Stored in a cookie so the server
 * reads it on every request; "current" clears the cookie and follows
 * whatever the admin makes current next.
 */
export function CohortSwitcher({ labels, current, value, hasUntagged }: CohortSwitch) {
  const router = useRouter();

  function choose(next: string) {
    const maxAge = 60 * 60 * 24 * 180;
    document.cookie =
      next === current
        ? `${COHORT_COOKIE}=; path=/; max-age=0; samesite=lax`
        : `${COHORT_COOKIE}=${encodeURIComponent(next)}; path=/; max-age=${maxAge}; samesite=lax`;
    router.refresh();
  }

  return (
    <label className="hidden items-center gap-2 md:flex">
      <span className="text-label-sm text-on-surface-variant">Cohort</span>
      <select
        value={value}
        onChange={(e) => choose(e.target.value)}
        className="rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-2 py-1.5 text-label-md text-on-surface outline-none focus:border-primary"
      >
        {labels.map((l) => (
          <option key={l} value={l}>
            {l}
            {l === current ? ' (current)' : ''}
          </option>
        ))}
        {hasUntagged && <option value={UNTAGGED}>No cohort yet</option>}
        <option value={ALL_COHORTS}>Every year</option>
      </select>
    </label>
  );
}
