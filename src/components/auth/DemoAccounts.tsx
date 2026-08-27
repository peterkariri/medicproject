'use client';

import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';
import { ROLE_LABELS } from '@/lib/roles';
import { ROLES } from '@/lib/types';

/**
 * Demo credentials for reviewers. These accounts skip the emailed code so the
 * product can be explored before SMTP is configured; accounts created through
 * sign-up always go through 2FA.
 */
const DEMO_PASSWORD = 'GhmpDemo!2025';

export function DemoAccounts({
  onSelectAccount,
}: {
  onSelectAccount?: (email: string, password: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-low p-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <span className="text-label-md font-semibold text-primary">Demo accounts (1-Click Login)</span>
        <Icon
          name="expand_more"
          size={18}
          className={cn('text-on-surface-variant transition-transform', open && 'rotate-180')}
        />
      </button>

      {open && (
        <div className="mt-4 flex flex-col gap-2">
          <p className="text-label-sm text-on-surface-variant">
            Password for every demo account:{' '}
            <button
              type="button"
              onClick={() => copy(DEMO_PASSWORD)}
              className="font-semibold text-primary underline"
            >
              {DEMO_PASSWORD}
            </button>
          </p>
          <ul className="flex flex-col gap-1">
            {ROLES.map((role) => {
              const email = `${role}@ghmp.health`;
              return (
                <li key={role} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-surface-container-high">
                  <div className="min-w-0 flex-1">
                    <span className="block text-label-md font-semibold text-on-surface">
                      {ROLE_LABELS[role]}
                    </span>
                    <span className="block truncate text-label-sm text-on-surface-variant">
                      {email}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copy(email)}
                      title="Copy email"
                      className="rounded p-1 text-on-surface-variant hover:text-primary"
                    >
                      <Icon name={copied === email ? 'check' : 'add'} size={16} />
                    </button>
                    {onSelectAccount && (
                      <button
                        type="button"
                        onClick={() => onSelectAccount(email, DEMO_PASSWORD)}
                        className="rounded-lg bg-primary/10 px-2.5 py-1 text-label-sm font-semibold text-primary hover:bg-primary/20"
                      >
                        Sign in
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
