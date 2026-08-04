'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { SearchInput } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import type { NetworkConnection, Person } from '@/lib/types';

export interface ConnectionRow {
  connection: NetworkConnection;
  person: Person;
}

const FILTERS = ['all', 'suggested', 'pending', 'connected'] as const;
type Filter = (typeof FILTERS)[number];

const LABEL: Record<NetworkConnection['status'], string> = {
  connected: 'Connected',
  suggested: 'Suggested',
  pending: 'Invitation pending',
};

/** Directory of professional connections with connect / accept actions. */
export function ConnectionList({ rows }: { rows: ConnectionRow[] }) {
  const [statuses, setStatuses] = useState<Record<string, NetworkConnection['status']>>(
    Object.fromEntries(rows.map((r) => [r.connection.id, r.connection.status])),
  );
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const { push } = useToast();

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(({ connection, person }) => {
      const status = statuses[connection.id] ?? connection.status;
      if (filter !== 'all' && status !== filter) return false;
      if (!q) return true;
      return (
        person.name.toLowerCase().includes(q) ||
        person.specialty.toLowerCase().includes(q) ||
        connection.relationship.toLowerCase().includes(q)
      );
    });
  }, [rows, statuses, filter, query]);

  async function connect(row: ConnectionRow, next: NetworkConnection['status']) {
    const previous = statuses[row.connection.id] ?? row.connection.status;
    setStatuses((current) => ({ ...current, [row.connection.id]: next }));
    setPendingId(row.connection.id);
    try {
      await api.patch(`/api/network/${row.connection.id}`, { status: next });
      push(
        next === 'connected'
          ? `Connected with ${row.person.name}`
          : `Request sent to ${row.person.name}`,
      );
      startTransition(() => router.refresh());
    } catch {
      setStatuses((current) => ({ ...current, [row.connection.id]: previous }));
      push('Could not update that connection', 'error');
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          label="Search your network"
          placeholder="Search by name, specialty or role"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          wrapperClassName="min-w-[16rem] flex-1"
        />
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setFilter(option)}
              aria-pressed={filter === option}
              className={
                filter === option
                  ? 'rounded-full border border-primary/20 bg-primary px-3 py-1.5 text-label-sm capitalize text-on-primary'
                  : 'rounded-full border border-outline-variant/30 px-3 py-1.5 text-label-sm capitalize text-on-surface-variant transition-colors hover:text-primary'
              }
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState icon="public" title="No connections match that filter" />
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {visible.map((row) => {
            const status = statuses[row.connection.id] ?? row.connection.status;
            return (
              <li
                key={row.connection.id}
                className="flex flex-col gap-3 rounded-2xl border border-outline-variant/20 bg-surface p-5"
              >
                <div className="flex items-start gap-3">
                  <Avatar name={row.person.name} id={row.person.id} size="lg" ring />
                  <div className="min-w-0 flex-1">
                    <p className="text-label-md font-semibold text-primary">{row.person.name}</p>
                    <p className="text-label-sm font-normal text-on-surface-variant">
                      {row.connection.relationship}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-label-sm font-normal text-on-surface-variant">
                      <Icon name="group" size={14} />
                      {row.connection.mutuals} mutual connections
                    </p>
                  </div>
                </div>

                <p className="text-label-md font-normal text-on-surface-variant">
                  {row.connection.reason}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <Chip
                    tone={
                      status === 'connected' ? 'success' : status === 'pending' ? 'info' : 'neutral'
                    }
                  >
                    {LABEL[status]}
                  </Chip>
                  <span className="flex-1" />
                  {status === 'connected' ? (
                    <Button size="sm" variant="outline" disabled>
                      <Icon name="check" size={16} />
                      Connected
                    </Button>
                  ) : status === 'pending' ? (
                    <Button
                      size="sm"
                      loading={pendingId === row.connection.id}
                      onClick={() => connect(row, 'connected')}
                    >
                      Accept invitation
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={pendingId === row.connection.id}
                      onClick={() => connect(row, 'pending')}
                    >
                      <Icon name="add" size={16} />
                      Connect
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
