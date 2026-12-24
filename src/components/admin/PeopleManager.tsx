'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Chip, type ChipTone } from '@/components/ui/Chip';
import { SearchInput, Select } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import { categoryShort } from '@/lib/categories';
import { ROLE_HOME, ROLE_LABELS } from '@/lib/roles';
import type { AccountState, PersonRow } from '@/lib/people-admin';

type Action = 'invite' | 'block' | 'unblock' | 'delete';
type Status = AccountState | 'blocked';

const STATUS: Record<Status, { label: string; tone: ChipTone }> = {
  active: { label: 'Signed up', tone: 'success' },
  unverified: { label: 'Email not confirmed', tone: 'info' },
  invited: { label: 'Invited', tone: 'primary' },
  none: { label: 'Not invited', tone: 'neutral' },
  locked: { label: 'Locked out', tone: 'risk' },
  blocked: { label: 'Blocked', tone: 'error' },
};

const ROLE_SHORT: Record<string, string> = { mentee: 'SYP', mentor: 'Mentor', coordinator: 'Coordinator', institution: 'Institution', admin: 'Admin' };
const statusOf = (p: PersonRow): Status => (p.blocked ? 'blocked' : p.account);
/** Invites go in small groups so each request stays short. */
const CHUNK: Record<Action, number> = { invite: 15, block: 200, unblock: 200, delete: 100 };
const PAGE = 100;

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Everyone on the platform, filterable, with the admin's actions: send (or
 * resend) the invite, block, unblock, delete. Each works on one person or on
 * everyone ticked.
 */
export function PeopleManager({ people, years, selfId }: { people: PersonRow[]; years: string[]; selfId: string }) {
  const router = useRouter();
  const { push } = useToast();
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('all');
  const [year, setYear] = useState('all');
  const [programme, setProgramme] = useState('all');
  const [status, setStatus] = useState('all');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [problems, setProblems] = useState<{ name: string; error: string }[]>([]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people.filter(
      (p) =>
        (!q || p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)) &&
        (role === 'all' || p.role === role) &&
        (year === 'all' || (year === 'none' ? p.cohorts.length === 0 : p.cohorts.includes(year))) &&
        (programme === 'all' || p.category === programme) &&
        (status === 'all' || statusOf(p) === status),
    );
  }, [people, query, role, year, programme, status]);

  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const pickedRows = [...picked].map((id) => byId.get(id)).filter((p): p is PersonRow => !!p);
  const allShownPicked = filtered.length > 0 && filtered.every((p) => picked.has(p.id));

  function toggle(id: string) {
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setPicked((s) => {
      const next = new Set(s);
      for (const p of filtered) {
        if (allShownPicked) next.delete(p.id);
        else if (p.id !== selfId) next.add(p.id);
      }
      return next;
    });
  }

  async function run(action: Action, rows: PersonRow[]) {
    const targets = rows.filter((p) => !(action !== 'invite' && p.id === selfId));
    if (targets.length === 0) return;
    const who = targets.length === 1 ? targets[0].name : `${targets.length} people`;

    if (action === 'delete') {
      const pairings = targets.reduce((n, p) => n + p.pairings, 0);
      const typed = window.prompt(
        `Delete ${who} for good?\n\nTheir account and invites go` +
          (pairings ? `, and ${pairings} pairing${pairings === 1 ? '' : 's'} with ${pairings === 1 ? 'its' : 'their'} sessions and messages` : '') +
          '. This cannot be undone. Blocking keeps everything and can be reversed.\n\nType DELETE to confirm.',
      );
      if (typed?.trim().toUpperCase() !== 'DELETE') return;
    } else {
      const verb = { invite: 'Email the invite to', block: 'Block', unblock: 'Unblock' }[action];
      const note =
        action === 'block'
          ? '\n\nThey are signed out, their invite links stop working, and they are left out of matching and letters until unblocked.'
          : action === 'invite'
            ? '\n\nPeople who already have an account are skipped.'
            : '';
      if (!window.confirm(`${verb} ${who}?${note}`)) return;
    }

    setBusy(action);
    setProblems([]);
    let done = 0;
    const failed: { name: string; error: string }[] = [];
    try {
      for (let i = 0; i < targets.length; i += CHUNK[action]) {
        const chunk = targets.slice(i, i + CHUNK[action]);
        const res = await api.post<{ results: { id: string; ok: boolean; error?: string }[] }>('/api/admin/people', {
          action,
          ids: chunk.map((p) => p.id),
        });
        for (const r of res.results) {
          if (r.ok) done++;
          else failed.push({ name: byId.get(r.id)?.name ?? r.id, error: r.error ?? 'Failed' });
        }
      }
      const past = { invite: 'Invited', block: 'Blocked', unblock: 'Unblocked', delete: 'Deleted' }[action];
      push(`${past} ${done}.${failed.length ? ` ${failed.length} not done — see below.` : ''}`, failed.length ? 'error' : 'success');
    } catch (err) {
      push(err instanceof Error ? err.message : 'That did not go through', 'error');
    } finally {
      setProblems(failed);
      setBusy(null);
      if (action === 'delete') setPicked(new Set());
      router.refresh();
    }
  }

  /** Opens this person's own console, as they see it, with every save refused. */
  async function viewAs(p: PersonRow) {
    setBusy('view');
    try {
      await api.put('/api/session', { personId: p.id });
      push(`Viewing as ${p.name}. Nothing can be saved until you return to your own console.`);
      router.push(ROLE_HOME[p.role]);
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : 'Could not open their view', 'error');
      setBusy(null);
    }
  }

  const options = (pairs: [string, string][]) => pairs.map(([value, label]) => ({ value, label }));

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="sm:col-span-2 lg:col-span-1 lg:self-end">
          <SearchInput label="Search by name or email" placeholder="Name or email" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <Select
          label="Role"
          showLabel
          value={role}
          onChange={(e) => setRole(e.target.value)}
          options={options([['all', 'Everyone'], ['mentor', 'Mentors'], ['mentee', 'SYPs'], ['coordinator', 'Coordinators'], ['admin', 'Admins'], ['institution', 'Institutions']])}
        />
        <Select
          label="Year"
          showLabel
          value={year}
          onChange={(e) => setYear(e.target.value)}
          options={options([['all', 'Every year'], ...years.map((y): [string, string] => [y, y]), ['none', 'No year']])}
        />
        <Select
          label="Programme"
          showLabel
          value={programme}
          onChange={(e) => setProgramme(e.target.value)}
          options={options([['all', 'Both'], ['general', 'General'], ['wmw', 'Women Mentoring Women']])}
        />
        <Select
          label="Status"
          showLabel
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={options([['all', 'Any'], ...(Object.entries(STATUS).map(([k, v]) => [k, v.label]) as [string, string][])])}
        />
      </div>

      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-lg bg-surface-container-low p-3">
        <label className="flex items-center gap-2 text-label-md text-on-surface">
          <input type="checkbox" className="h-4 w-4 accent-primary" checked={allShownPicked} onChange={toggleAll} />
          {picked.size ? `${picked.size} selected` : `Select all ${filtered.length}`}
        </label>
        {picked.size > 0 && (
          <>
            <Button size="sm" loading={busy === 'invite'} disabled={!!busy} onClick={() => run('invite', pickedRows)}>
              Send invite
            </Button>
            <Button size="sm" variant="outline" loading={busy === 'block'} disabled={!!busy} onClick={() => run('block', pickedRows)}>
              Block
            </Button>
            <Button size="sm" variant="outline" loading={busy === 'unblock'} disabled={!!busy} onClick={() => run('unblock', pickedRows)}>
              Unblock
            </Button>
            <Button size="sm" variant="ghost" className="text-error" loading={busy === 'delete'} disabled={!!busy} onClick={() => run('delete', pickedRows)}>
              Delete
            </Button>
            <button type="button" className="ml-auto text-label-sm text-on-surface-variant hover:text-primary" onClick={() => setPicked(new Set())}>
              Clear
            </button>
          </>
        )}
        <span className="ml-auto text-label-sm text-on-surface-variant">
          {filtered.length} of {people.length}
        </span>
      </div>

      {problems.length > 0 && (
        <div className="rounded-lg border border-error/30 p-3">
          <p className="text-label-md font-semibold text-error">Not done</p>
          <ul className="mt-1 flex flex-col gap-1 text-label-sm text-on-surface-variant">
            {problems.map((p, i) => (
              <li key={i}>
                {p.name} — {p.error}
              </li>
            ))}
          </ul>
        </div>
      )}

      <ul className="flex flex-col divide-y divide-outline-variant/30 rounded-lg border border-outline-variant/30">
        {filtered.slice(0, shown).map((p) => {
          const s = STATUS[statusOf(p)];
          const isSelf = p.id === selfId;
          const canInvite = !p.blocked && (p.account === 'none' || p.account === 'invited') && p.role !== 'admin' && p.role !== 'institution';
          return (
            <li key={p.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:gap-4">
              <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 shrink-0 accent-primary"
                  checked={picked.has(p.id)}
                  disabled={isSelf}
                  onChange={() => toggle(p.id)}
                  aria-label={`Select ${p.name}`}
                />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-label-lg font-semibold text-on-surface">{p.name}</span>
                    <Chip tone={s.tone}>{s.label}</Chip>
                  </span>
                  <span className="block truncate text-label-sm text-on-surface-variant">{p.email}</span>
                  <span className="block text-label-sm text-on-surface-variant">
                    {[
                      ROLE_SHORT[p.role] ?? ROLE_LABELS[p.role],
                      p.category ? categoryShort(p.category) : null,
                      p.cohorts.length ? p.cohorts.join(', ') : null,
                      p.pairedWith.length ? `Paired with ${p.pairedWith.join(', ')}` : null,
                      p.invitedAt && p.account !== 'active' ? `Invite sent ${shortDate(p.invitedAt)}` : null,
                      p.lastLoginAt ? `Last signed in ${shortDate(p.lastLoginAt)}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
              </label>
              <div className="flex shrink-0 flex-wrap gap-2 pl-7 sm:pl-0">
                {p.role !== 'admin' && (
                  <Button size="sm" variant="ghost" className="whitespace-nowrap" disabled={!!busy} onClick={() => viewAs(p)}>
                    View as
                  </Button>
                )}
                {canInvite && (
                  <Button size="sm" variant="outline" className="whitespace-nowrap" disabled={!!busy} onClick={() => run('invite', [p])}>
                    {p.account === 'invited' ? 'Resend invite' : 'Send invite'}
                  </Button>
                )}
                {!isSelf && (
                  <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => run(p.blocked ? 'unblock' : 'block', [p])}>
                    {p.blocked ? 'Unblock' : 'Block'}
                  </Button>
                )}
                {!isSelf && (
                  <Button size="sm" variant="ghost" className="text-error" disabled={!!busy} onClick={() => run('delete', [p])}>
                    Delete
                  </Button>
                )}
              </div>
            </li>
          );
        })}
        {filtered.length === 0 && <li className="p-6 text-center text-label-md text-on-surface-variant">Nobody matches these filters.</li>}
      </ul>
      {filtered.length > shown && (
        <Button variant="outline" onClick={() => setShown((n) => n + PAGE)}>
          Show {Math.min(PAGE, filtered.length - shown)} more
        </Button>
      )}
    </div>
  );
}
