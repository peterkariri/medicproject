'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import type { Insight } from '@/lib/types';

/** Dismissible AI insight. Dismissal is persisted so it stays gone on refresh. */
export function InsightCard({
  insight,
  href,
  className,
}: {
  insight: Insight;
  href?: string;
  className?: string;
}) {
  const [visible, setVisible] = useState(true);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { push } = useToast();

  if (!visible) return null;

  async function dismiss() {
    setVisible(false);
    try {
      await api.delete(`/api/insights/${insight.id}`);
      push('Insight dismissed');
      startTransition(() => router.refresh());
    } catch {
      setVisible(true);
      push('Could not dismiss that insight', 'error');
    }
  }

  return (
    <Callout
      eyebrow={insight.eyebrow}
      title={insight.title}
      className={className}
      actions={
        <>
          {href ? (
            <Button
              size="sm"
              onClick={() => startTransition(() => router.push(href))}
              disabled={pending}
            >
              {insight.primaryAction}
              <Icon name="arrow_forward" size={16} />
            </Button>
          ) : (
            <Button size="sm" onClick={() => push(`${insight.primaryAction} started`)}>
              {insight.primaryAction}
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={dismiss}>
            {insight.secondaryAction}
          </Button>
        </>
      }
    >
      {insight.body}
    </Callout>
  );
}
