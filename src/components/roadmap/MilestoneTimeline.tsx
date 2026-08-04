'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { ProgressBar } from '@/components/ui/ProgressRing';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import type { Milestone } from '@/lib/types';

const STEP = 20;

/**
 * Vertical career timeline. The current milestone can be advanced in place —
 * reaching 100% completes it and promotes the next one, which is why the whole
 * list is refreshed from the server after each update.
 */
export function MilestoneTimeline({ milestones }: { milestones: Milestone[] }) {
  const [rows, setRows] = useState(milestones);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const { push } = useToast();

  async function advance(milestone: Milestone) {
    const next = Math.min(100, milestone.progress + STEP);
    setPendingId(milestone.id);
    try {
      const updated = await api.patch<Milestone>(`/api/milestones/${milestone.id}`, {
        progress: next,
      });
      setRows((current) => current.map((m) => (m.id === updated.id ? updated : m)));
      push(
        updated.status === 'completed'
          ? `${updated.title} completed`
          : `${updated.title} at ${updated.progress}%`,
      );
      startTransition(() => router.refresh());
    } catch {
      push('Could not update that milestone', 'error');
    } finally {
      setPendingId(null);
    }
  }

  return (
    <ol className="relative flex flex-col gap-6 pl-10">
      <span
        className="absolute bottom-6 left-[15px] top-4 w-px bg-outline-variant/40"
        aria-hidden
      />
      {rows.map((milestone) => {
        const done = milestone.status === 'completed';
        const current = milestone.status === 'current';
        return (
          <li key={milestone.id} className="relative">
            <span
              className={cn(
                'absolute -left-10 top-1 flex h-8 w-8 items-center justify-center rounded-full border-2',
                done && 'border-secondary bg-secondary-container/40 text-secondary',
                current && 'border-primary bg-primary text-on-primary',
                !done && !current && 'border-outline-variant bg-surface text-outline',
              )}
            >
              <Icon name={done ? 'check' : current ? 'target' : 'lock'} size={16} />
            </span>

            <div
              className={cn(
                'rounded-2xl border p-5 transition-shadow',
                current
                  ? 'border-primary/20 bg-primary-fixed/20 shadow-sm'
                  : 'border-outline-variant/20 bg-surface',
              )}
            >
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <h3 className="text-body-lg font-semibold text-primary">{milestone.title}</h3>
                <Chip tone={done ? 'success' : current ? 'primary' : 'neutral'}>
                  {milestone.period}
                </Chip>
              </div>
              <p className="text-label-md font-normal text-on-surface-variant">
                {milestone.description}
              </p>

              {current && (
                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-label-sm">
                    <span className="text-on-surface-variant">{milestone.dueLabel}</span>
                    <span className="text-primary">{milestone.progress}%</span>
                  </div>
                  <ProgressBar
                    value={milestone.progress}
                    barClassName="bg-primary"
                    height="md"
                    label={`${milestone.title} progress`}
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    className="mt-4"
                    loading={pendingId === milestone.id}
                    disabled={pendingId === milestone.id}
                    onClick={() => advance(milestone)}
                  >
                    <Icon name="trending_up" size={16} />
                    Log progress (+{STEP}%)
                  </Button>
                </div>
              )}

              {done && (
                <p className="mt-3 flex items-center gap-1.5 text-label-sm text-secondary">
                  <Icon name="check_circle" size={16} filled />
                  {milestone.dueLabel}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
