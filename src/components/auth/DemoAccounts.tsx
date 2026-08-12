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

export function DemoAccounts() {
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
        {/* The leading glyph was decoration; the label carries it on its own,
            and the logged-out surface is deliberately icon-free. The chevron
            below stays — it reports whether the panel is open. */}
        <span className="text-label-md font-semibold text-primary">Demo accounts</span>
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
                <li key={role}>
                  <button
                    type="button"
                    onClick={() => copy(email)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-surface-container-high"
                  >
                    <span className="text-label-md text-on-surface-variant">
                      {ROLE_LABELS[role]}
                    </span>
                    <span className="flex items-center gap-2 text-label-sm text-primary">
                      {email}
                      <Icon name={copied === email ? 'check' : 'add'} size={14} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
