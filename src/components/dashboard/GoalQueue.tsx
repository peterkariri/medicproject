'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import type { Goal, GoalStatus, Person } from '@/lib/types';

export interface QueuedGoal extends Goal {
  menteeName: string;
}

/**
 * Mentor's pending-goal queue. Decisions are optimistic — the row leaves the
 * list immediately and is restored if the request fails.
 */
export function GoalQueue({ goals }: { goals: QueuedGoal[]; mentor?: Person }) {
  const [decided, setDecided] = useState<Record<string, true>>({});
  const [, startTransition] = useTransition();
  const router = useRouter();
  const { push } = useToast();

  const visible = goals.filter((g) => !decided[g.id]);

  async function decide(goal: QueuedGoal, status: Exclude<GoalStatus, 'pending'>) {
    setDecided((d) => ({ ...d, [goal.id]: true }));
    try {
      await api.patch(`/api/goals/${goal.id}`, { status });
      push(`${goal.title} ${status}`);
      startTransition(() => router.refresh());
    } catch {
      setDecided((d) => {
        const next = { ...d };
        delete next[goal.id];
        return next;
      });
      push('Could not record that decision', 'error');
    }
  }

  if (visible.length === 0) {
    return (
      <EmptyState
        icon="assignment_turned_in"
        title="Queue clear"
        description="Every submitted goal has been reviewed."
      />
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {visible.map((goal) => (
        <li
          key={goal.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-outline-variant/20 bg-surface p-4"
        >
          <div className="min-w-0 flex-1 basis-32">
            <p className="text-label-md font-semibold text-primary">{goal.title}</p>
            <p className="truncate text-label-sm font-normal text-on-surface-variant">
              {goal.menteeName}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <IconButton
              label={`Reject ${goal.title}`}
              variant="outline"
              onClick={() => decide(goal, 'rejected')}
            >
              <Icon name="close" size={20} />
            </IconButton>
            <IconButton
              label={`Approve ${goal.title}`}
              variant="primary"
              onClick={() => decide(goal, 'approved')}
            >
              <Icon name="check" size={20} />
            </IconButton>
          </div>
        </li>
      ))}
    </ul>
  );
}
