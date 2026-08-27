'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button, LinkButton } from '@/components/ui/Button';
import { Chip, HealthChip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import type { HealthBand, HealthResult } from '@/lib/types';

export interface QueueRow {
  mentorshipId: string;
  pairLabel: string;
  track: string;
  score: number;
  band: HealthBand;
  summary: string;
  summaryIcon: IconName;
}

/**
 * At-risk pairs awaiting a coordinator decision. Intervening is a real state
 * change server-side (it resets the inactivity clock and schedules a session),
 * so the returned health score is shown immediately on the row.
 */
export function InterventionQueue({
  rows,
  compact,
  canOpenWorkspace = false,
}: {
  rows: QueueRow[];
  compact?: boolean;
  /**
   * Only an admin passes `canReadPrivate()` for a pairing they are not part
   * of (see `src/lib/auth/access.ts`) — a coordinator is oversight-only, so
   * the Workspace link 404s for them. Default false so every existing caller
   * stays correct; pass true only from a page rendered for an admin.
   */
  canOpenWorkspace?: boolean;
}) {
  const [resolved, setResolved] = useState<Record<string, number>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const { push } = useToast();

  async function intervene(row: QueueRow) {
    setPendingId(row.mentorshipId);
    try {
      const result = await api.post<{ health: HealthResult }>(
        `/api/mentorships/${row.mentorshipId}/intervene`,
        { note: `Re-engagement session scheduled for ${row.pairLabel}` },
      );
      setResolved((current) => ({ ...current, [row.mentorshipId]: result.health.score }));
      push(`${row.pairLabel} re-engaged — health now ${result.health.score}%`);
      startTransition(() => router.refresh());
    } catch {
      push('Could not record that intervention', 'error');
    } finally {
      setPendingId(null);
    }
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon="check_circle"
        title="No pairs at risk"
        description="Every active mentorship is above the intervention threshold."
      />
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => {
        const newScore = resolved[row.mentorshipId];
        const done = newScore !== undefined;
        return (
          <li
            key={row.mentorshipId}
            className={cn(
              'flex flex-wrap items-center gap-4 rounded-2xl border p-4 transition-colors',
              done
                ? 'border-secondary/30 bg-secondary-container/15'
                : 'border-error/20 bg-error-container/10',
            )}
          >
            <div className="min-w-[12rem] flex-1">
              <p className="text-label-md font-semibold text-primary">{row.pairLabel}</p>
              <p className="text-label-sm font-normal text-on-surface-variant">{row.track}</p>
            </div>

            <div className="text-center">
              <p
                className={cn(
                  'text-headline-md leading-none',
                  done ? 'text-secondary' : 'text-error',
                )}
              >
                {done ? newScore : row.score}%
              </p>
              <p className="text-label-sm font-normal text-on-surface-variant">Health score</p>
            </div>

            {!compact && (
              <p className="flex min-w-[10rem] items-center gap-1.5 text-label-sm font-normal text-on-surface-variant">
                <Icon name={row.summaryIcon} size={16} />
                {row.summary}
              </p>
            )}

            {done ? (
              <Chip tone="success" icon="check_circle">
                Session scheduled
              </Chip>
            ) : (
              <HealthChip band={row.band} />
            )}

            <div className="ml-auto flex gap-2">
              {canOpenWorkspace && (
                <LinkButton href={`/workspace/${row.mentorshipId}`} size="sm" variant="ghost">
                  Workspace
                </LinkButton>
              )}
              <Button
                size="sm"
                variant={done ? 'outline' : 'primary'}
                disabled={done || pendingId === row.mentorshipId}
                loading={pendingId === row.mentorshipId}
                onClick={() => intervene(row)}
              >
                {done ? 'Intervened' : 'Intervene'}
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
