'use client';

import { useMemo, useState } from 'react';
import { Chip, type ChipTone } from '@/components/ui/Chip';
import { SearchInput } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon, type IconName } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';
import { formatDate, relativeTime } from '@/lib/format';
import type { ArchiveEntry } from '@/lib/types';

const KIND_ICON: Record<ArchiveEntry['kind'], IconName> = {
  mentorship: 'handshake',
  session: 'video_camera_front',
  project: 'science',
  report: 'table_chart',
};

const KIND_TONE: Record<ArchiveEntry['kind'], ChipTone> = {
  mentorship: 'primary',
  session: 'info',
  project: 'success',
  report: 'neutral',
};

const FILTERS: (ArchiveEntry['kind'] | 'all')[] = [
  'all',
  'mentorship',
  'session',
  'project',
  'report',
];

/** Filterable archive timeline. */
export function ArchiveBrowser({ entries }: { entries: ArchiveEntry[] }) {
  const [kind, setKind] = useState<(typeof FILTERS)[number]>('all');
  const [query, setQuery] = useState('');

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (kind !== 'all' && entry.kind !== kind) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) || entry.summary.toLowerCase().includes(q)
      );
    });
  }, [entries, kind, query]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          label="Search the archive"
          placeholder="Search titles and summaries"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          wrapperClassName="min-w-[16rem] flex-1"
        />
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setKind(option)}
              aria-pressed={kind === option}
              className={cn(
                'rounded-full border px-3 py-1.5 text-label-sm capitalize transition-colors',
                kind === option
                  ? 'border-primary/20 bg-primary text-on-primary'
                  : 'border-outline-variant/30 text-on-surface-variant hover:text-primary',
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState icon="inventory_2" title="Nothing matches that filter" />
      ) : (
        <ol className="relative flex flex-col gap-6 pl-10">
          <span
            className="absolute bottom-4 left-[15px] top-4 w-px bg-outline-variant/40"
            aria-hidden
          />
          {visible.map((entry) => (
            <li key={entry.id} className="relative">
              <span className="absolute -left-10 top-1 flex h-8 w-8 items-center justify-center rounded-full border border-outline-variant/40 bg-surface text-on-surface-variant">
                <Icon name={KIND_ICON[entry.kind]} size={16} />
              </span>
              <div className="rounded-2xl border border-outline-variant/20 bg-surface p-5">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <h3 className="text-body-lg font-semibold text-primary">{entry.title}</h3>
                  <Chip tone={KIND_TONE[entry.kind]}>{entry.kind}</Chip>
                </div>
                <p className="text-label-md font-normal text-on-surface-variant">{entry.summary}</p>
                <p className="mt-2 flex items-center gap-1.5 text-label-sm font-normal text-on-surface-variant">
                  <Icon name="schedule" size={14} />
                  Closed {formatDate(entry.closedAt)} · {relativeTime(entry.closedAt)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
