'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import { CATEGORIES, type PersonCategory } from '@/lib/categories';
import type { LetterStatus } from '@/lib/letters';

type Kind = 'invite' | 'match';
type Role = 'mentor' | 'mentee';

interface Failure {
  personId: string;
  name: string;
  email: string;
  error: string;
}

const ROWS: { kind: Kind; role: Role; label: string; hint: string }[] = [
  { kind: 'invite', role: 'mentor', label: 'Invite mentors', hint: 'Selection letter with a link to set their own password' },
  { kind: 'invite', role: 'mentee', label: 'Invite SYPs', hint: 'Selection letter with a link to set their own password' },
  { kind: 'match', role: 'mentor', label: 'Tell mentors their SYPs', hint: 'Names and emails of their SYPs, and the programme dates' },
  { kind: 'match', role: 'mentee', label: 'Tell SYPs their mentor', hint: 'Their mentor, the sessions the mentor has scheduled, and the programme dates' },
];

/**
 * Step 4 of a year: the letters. Each programme is listed apart, because the
 * letters say which programme they are for. Every button sends only what has
 * not been sent, so pressing it again after an upload or a new match reaches
 * just the new people.
 */
export function YearLetters({ year }: { year: string }) {
  const { push } = useToast();
  const [status, setStatus] = useState<Partial<Record<PersonCategory, LetterStatus>>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [running, setRunning] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [failures, setFailures] = useState<Failure[]>([]);

  const load = useCallback(async () => {
    try {
      const pairs = await Promise.all(
        CATEGORIES.map(async (c) => {
          const s = await api.get<LetterStatus>(`/api/admin/letters?cohort=${encodeURIComponent(year)}&category=${c.id}`);
          return [c.id, s] as const;
        }),
      );
      setStatus(Object.fromEntries(pairs));
      setProblem(null);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'Could not check the letters');
    }
  }, [year]);

  useEffect(() => {
    void load();
  }, [load]);

  async function send(kind: Kind, role: Role, category: PersonCategory, toSend: number) {
    const row = ROWS.find((r) => r.kind === kind && r.role === role)!;
    const programme = CATEGORIES.find((c) => c.id === category)!.short;
    if (!window.confirm(`${row.label} (${programme} ${year}): email ${toSend} ${toSend === 1 ? 'person' : 'people'} now?`)) return;

    const id = `${kind}-${role}-${category}`;
    setRunning(id);
    setFailures([]);
    let sent = 0;
    const failed: Failure[] = [];
    try {
      for (;;) {
        setProgress(`Sending… ${sent} of ${toSend}`);
        const res = await api.post<{ sent: number; failed: Failure[]; remaining: number }>('/api/admin/letters', {
          kind,
          role,
          cohort: year,
          category,
          skip: failed.map((f) => f.personId),
        });
        sent += res.sent;
        failed.push(...res.failed);
        if (res.remaining === 0 || res.sent + res.failed.length === 0) break;
      }
      const text = `Sent ${sent}.${failed.length ? ` ${failed.length} could not be sent — see the list below.` : ''}`;
      push(text, failed.length ? 'error' : 'success');
    } catch (err) {
      push(err instanceof Error ? err.message : 'Sending stopped', 'error');
    } finally {
      setFailures(failed);
      setProgress(null);
      setRunning(null);
      void load();
    }
  }

  const transport = Object.values(status)[0]?.transport;

  return (
    <div className="flex flex-col gap-4">
      {problem && <p className="text-label-md text-error">{problem}</p>}
      {transport === 'log' && (
        <p className="rounded-lg bg-error-container/40 p-3 text-label-md text-on-error-container">
          Email is not set up on this server, so letters can&rsquo;t go out yet. Add <span className="font-mono">RESEND_API_KEY</span> and{' '}
          <span className="font-mono">MAIL_FROM</span> to the server&rsquo;s environment and restart it.
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {CATEGORIES.map((c) => {
          const s = status[c.id];
          return (
            <div key={c.id} className="rounded-lg bg-surface-container-low p-3 sm:p-4">
              <p className="text-label-lg font-semibold text-on-surface">{c.label}</p>
              <ul className="mt-2 flex flex-col divide-y divide-outline-variant/30">
                {ROWS.map((r) => {
                  const counts = s?.[r.kind][r.role];
                  const id = `${r.kind}-${r.role}-${c.id}`;
                  const detail = !counts
                    ? 'Checking…'
                    : counts.total === 0
                      ? r.kind === 'invite'
                        ? 'Nobody uploaded yet'
                        : 'Nobody matched yet'
                      : [
                          `${counts.sent} sent`,
                          r.kind === 'invite' && counts.active ? `${counts.active} already signed up` : null,
                          `${counts.toSend} to send`,
                        ]
                          .filter(Boolean)
                          .join(' · ');
                  return (
                    <li key={r.label} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="text-label-md font-semibold text-on-surface">{r.label}</p>
                        <p className="text-label-sm text-on-surface-variant">{running === id && progress ? progress : detail}</p>
                        <p className="hidden text-label-sm text-on-surface-variant/80 sm:block">{r.hint}</p>
                      </div>
                      <Button
                        size="sm"
                        className="shrink-0 whitespace-nowrap"
                        variant={counts?.toSend ? 'primary' : 'outline'}
                        loading={running === id}
                        disabled={!!running || !counts?.toSend || transport === 'log'}
                        onClick={() => counts && send(r.kind, r.role, c.id, counts.toSend)}
                      >
                        {counts?.toSend ? `Send ${counts.toSend}` : 'Done'}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>

      {failures.length > 0 && (
        <div className="rounded-lg border border-error/30 p-3">
          <p className="text-label-md font-semibold text-error">Not sent</p>
          <ul className="mt-1 flex flex-col gap-1 text-label-sm text-on-surface-variant">
            {failures.map((f) => (
              <li key={f.personId}>
                {f.name} &lt;{f.email}&gt; — {f.error}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
