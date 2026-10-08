'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api-client';

export interface ApplicationRow {
  id: string;
  name: string;
  email: string;
  requestedRole: 'mentor' | 'mentee';
  institutionName: string;
  specialty: string;
  stage: string;
  location: string;
  motivation: string | null;
  createdAt: string;
}

/**
 * The queue an admin works through to open accounts.
 *
 * Approving here is the only action in the product that turns an application
 * into a login, so each row states plainly what it is about to grant. The
 * requested role is shown as a request — the approve control sends the role
 * being granted, which defaults to what was asked for but does not have to be.
 */
export function ApplicationQueue({ rows }: { rows: ApplicationRow[] }) {
  const [pending, setPending] = useState(rows);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const toast = useToast();

  async function review(row: ApplicationRow, action: 'approve' | 'reject', role?: string) {
    setBusyId(row.id);
    try {
      await api.post('/api/admin/applications', { id: row.id, action, role });
      setPending((rs) => rs.filter((r) => r.id !== row.id));
      toast.push(
        action === 'approve'
          ? `${row.name} can now sign in as a ${role ?? row.requestedRole}.`
          : `${row.name}'s application was declined.`,
      );
      startTransition(() => router.refresh());
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : 'That did not go through. Try again.');
    } finally {
      setBusyId(null);
    }
  }

  if (pending.length === 0) {
    return (
      <EmptyState
        icon="assignment_turned_in"
        title="No applications waiting"
        description="New mentor and mentee applications land here for review before any account is opened."
      />
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {pending.map((row) => {
        const open = openId === row.id;
        const busy = busyId === row.id;
        return (
          <li
            key={row.id}
            className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-label-lg font-bold text-on-surface">{row.name}</p>
                <p className="mt-0.5 break-all text-label-sm text-on-surface-variant">{row.email}</p>
                <p className="mt-1 text-label-sm text-outline">
                  {[row.institutionName, row.specialty, row.stage, row.location]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <Chip tone={row.requestedRole === 'mentor' ? 'success' : 'info'} icon="group">
                Requests {row.requestedRole}
              </Chip>
            </div>

            {row.motivation && (
              <>
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : row.id)}
                  aria-expanded={open}
                  className="mt-3 inline-flex items-center gap-1 text-label-sm font-semibold text-primary transition-colors hover:text-on-surface"
                >
                  {open ? 'Hide statement' : 'Read their statement'}
                  <Icon
                    name="expand_more"
                    size={14}
                    className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
                  />
                </button>
                <div
                  className={`grid transition-all duration-300 ease-in-out ${
                    open ? 'mt-2 grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="whitespace-pre-line text-label-sm leading-relaxed text-on-surface-variant">
                      {row.motivation}
                    </p>
                  </div>
                </div>
              </>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                disabled={busy}
                onClick={() => review(row, 'approve', row.requestedRole)}
              >
                {busy ? 'Working…' : `Approve as ${row.requestedRole}`}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  review(row, 'approve', row.requestedRole === 'mentor' ? 'mentee' : 'mentor')
                }
              >
                Approve as {row.requestedRole === 'mentor' ? 'mentee' : 'mentor'}
              </Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => review(row, 'reject')}>
                Decline
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
