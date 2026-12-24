'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import { ROLE_HOME, ROLE_LABELS } from '@/lib/roles';
import type { Role } from '@/lib/types';

/** Always-visible reminder that an admin is previewing someone else's console. */
export function ImpersonationBanner({ role, name }: { role: Role; name: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { push } = useToast();

  async function exit() {
    try {
      await api.put('/api/session', { role: null });
      push('Back in your own console');
      startTransition(() => {
        router.push(ROLE_HOME.admin);
        router.refresh();
      });
    } catch {
      push('Could not leave preview mode', 'error');
    }
  }

  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-risk/30 bg-risk-container/60 px-4 py-3 text-label-md text-on-risk-container">
      <Icon name="switch_account" size={18} />
      <span className="flex-1">
        You are viewing <strong>{name}</strong>&rsquo;s {ROLE_LABELS[role]} console as an administrator.
        Read only: nothing you do here is saved.
      </span>
      <button
        type="button"
        onClick={exit}
        disabled={pending}
        className="rounded-lg border border-on-risk-container/30 px-3 py-1.5 text-label-sm transition-colors hover:bg-on-risk-container/10"
      >
        Exit preview
      </button>
    </div>
  );
}
