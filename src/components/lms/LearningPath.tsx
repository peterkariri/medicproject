'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { ProgressBar } from '@/components/ui/ProgressRing';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import { api, ApiError } from '@/lib/api-client';
import type { MenteeView } from '@/lib/lms';
import { ResourceIcon, resourceMeta } from './ResourceIcon';

type Step = MenteeView['modules'][number];

function StepCard({ step, index, readOnly }: { step: Step; index: number; readOnly: boolean }) {
  const router = useRouter();
  const { push } = useToast();
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();
  const locked = step.state === 'locked';
  const done = step.state === 'completed';

  async function send(body: unknown, message?: string) {
    setBusy(true);
    try {
      await api.post('/api/lms/progress', body);
      if (message) push(message);
      startTransition(() => router.refresh());
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Could not save that. Try again.', 'error');
    } finally {
      setBusy(false);
    }
  }

  const ticked = new Set(step.completedResourceIds);
  const ticks = step.resources.filter((r) => ticked.has(r.id)).length;

  return (
    <Card className={cn('flex flex-col gap-4', locked && 'opacity-70')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-label-md font-semibold',
              done ? 'bg-secondary text-on-secondary' : locked ? 'bg-surface-container text-on-surface-variant' : 'bg-primary text-on-primary',
            )}
          >
            {done ? <Icon name="check" size={18} /> : locked ? <Icon name="lock" size={16} /> : index + 1}
          </span>
          <div className="min-w-0">
            <p className="text-label-sm uppercase tracking-wide text-on-surface-variant">Stage {index + 1}</p>
            <h3 className="text-body-lg font-semibold text-primary">{step.title}</h3>
            {step.description && (
              <p className="mt-1 whitespace-pre-line text-body-md text-on-surface-variant">{step.description}</p>
            )}
          </div>
        </div>
        <Chip
          tone={done ? 'success' : locked ? 'neutral' : 'primary'}
          icon={done ? 'check_circle' : locked ? 'lock' : 'lock_open'}
        >
          {done ? 'Completed' : locked ? 'Locked' : step.openedBy === 'mentor' ? 'Opened by your mentor' : 'Open'}
        </Chip>
      </div>

      {locked ? (
        <p className="text-label-md text-on-surface-variant">
          Opens when you finish stage {index} ({step.resourceCount} resource{step.resourceCount === 1 ? '' : 's'} waiting).
        </p>
      ) : (
        <>
          {step.resources.length > 0 && (
            <>
              <ProgressBar value={(ticks / step.resources.length) * 100} label={`${step.title} progress`} barClassName="bg-secondary" />
              <ul className="flex flex-col divide-y divide-outline-variant/30">
                {step.resources.map((r) => {
                  const isDone = ticked.has(r.id);
                  return (
                    <li key={r.id} className="flex items-start gap-3 py-2.5">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isDone}
                        aria-label={`Mark "${r.title}" as done`}
                        disabled={busy || readOnly}
                        onClick={() => send({ resourceId: r.id, done: !isDone })}
                        className={cn(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded border-2 transition-colors disabled:cursor-not-allowed',
                          isDone ? 'border-secondary bg-secondary text-on-secondary' : 'border-outline-variant hover:border-primary',
                        )}
                      >
                        {isDone && <Icon name="check" size={16} />}
                      </button>
                      <ResourceIcon resource={r} />
                      <div className="min-w-0 flex-1">
                        <p className={cn('truncate text-label-md font-semibold text-primary', isDone && 'text-on-surface-variant line-through')}>
                          {r.title}
                        </p>
                        <p className="text-label-sm text-on-surface-variant">{resourceMeta(r)}</p>
                        {r.note && <p className="mt-1 whitespace-pre-line text-body-md text-on-surface">{r.note}</p>}
                      </div>
                      <a
                        href={r.url ?? '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant px-3 py-1.5 text-label-sm text-on-surface hover:bg-surface-container-high"
                      >
                        <Icon name="open_in_new" size={16} />
                        Open
                      </a>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {!done && step.resources.length === 0 && (
            <div>
              <Button size="sm" disabled={busy || readOnly} onClick={() => send({ moduleId: step.id, complete: true }, 'Module complete')}>
                <Icon name="check_circle" size={16} />
                Mark module complete
              </Button>
            </div>
          )}
          {done && step.completedAt && (
            <p className="text-label-sm text-on-surface-variant">
              Completed {new Date(step.completedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
            </p>
          )}
        </>
      )}
    </Card>
  );
}

/** An SYP's track: every module in order, each opening once the one before is done. */
export function LearningPath({ path, readOnly = false }: { path: MenteeView; readOnly?: boolean }) {
  if (path.modules.length === 0) {
    return (
      <Card>
        <EmptyState
          icon="school"
          title="No modules yet"
          description="The modules of your track appear here, one stage at a time, as the programme team adds them."
        />
      </Card>
    );
  }
  const done = path.modules.filter((m) => m.state === 'completed').length;
  const pct = Math.round((done / path.modules.length) * 100);
  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-label-sm uppercase tracking-wide text-on-surface-variant">Your track</p>
          <h2 className="text-headline-md text-primary">{path.label}</h2>
        </div>
        <div className="w-full max-w-xs">
          <div className="mb-1 flex justify-between text-label-sm text-on-surface-variant">
            <span>{done} of {path.modules.length} modules complete</span>
            <span className="font-semibold text-primary">{pct}%</span>
          </div>
          <ProgressBar value={pct} height="md" label="Learning path completion" barClassName="bg-primary" />
        </div>
      </div>
      {readOnly && (
        <p className="flex items-center gap-2 text-label-md text-on-surface-variant">
          <Icon name="visibility" size={18} />
          Console preview: read only.
        </p>
      )}
      <ol className="flex flex-col gap-4">
        {path.modules.map((step, i) => (
          <li key={step.id}>
            <StepCard step={step} index={i} readOnly={readOnly} />
          </li>
        ))}
      </ol>
    </section>
  );
}
