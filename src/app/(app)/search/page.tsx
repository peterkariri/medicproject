import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, CardHeader } from '@/components/ui/Card';
import { Chip, type ChipTone } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon, type IconName } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { SearchField } from '@/components/search/SearchField';
import { scopeOf, search, type SearchHit } from '@/lib/db';
import { getSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Search' };

const KIND_META: Record<SearchHit['kind'], { label: string; icon: IconName; tone: ChipTone }> = {
  person: { label: 'Person', icon: 'person', tone: 'primary' },
  mentorship: { label: 'Mentorship', icon: 'handshake', tone: 'info' },
  project: { label: 'Research', icon: 'science', tone: 'success' },
  publication: { label: 'Publication', icon: 'menu_book', tone: 'neutral' },
  grant: { label: 'Funding', icon: 'workspace_premium', tone: 'success' },
  archive: { label: 'Archive', icon: 'inventory_2', tone: 'neutral' },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await getSession();
  const { q = '' } = await searchParams;
  const hits = search(q, scopeOf({ role: session.role, programmeId: session.user.programmeId }));

  const groups = (Object.keys(KIND_META) as SearchHit['kind'][])
    .map((kind) => ({ kind, items: hits.filter((h) => h.kind === kind) }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Search"
        description="People, pairings, research and archived records in one index."
      />

      <Card>
        <SearchField initialQuery={q} />
      </Card>

      {q.trim().length < 2 ? (
        <Card>
          <EmptyState
            icon="search"
            title="Type at least two characters"
            description="Try a name, a specialty, a journal or a mentorship track."
          />
        </Card>
      ) : hits.length === 0 ? (
        <Card>
          <EmptyState
            icon="search"
            title={`Nothing matched “${q}”`}
            description="Check the spelling, or search for a specialty instead."
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          <p className="text-label-md text-on-surface-variant">
            {hits.length} result{hits.length === 1 ? '' : 's'} for{' '}
            <span className="font-semibold text-primary">{q}</span>
          </p>

          {groups.map((group) => (
            <Card key={group.kind}>
              <CardHeader
                size="sm"
                icon={KIND_META[group.kind].icon}
                title={KIND_META[group.kind].label}
                subtitle={`${group.items.length} match${group.items.length === 1 ? '' : 'es'}`}
              />
              <ul className="flex flex-col gap-2">
                {group.items.map((hit) => (
                  <li key={`${hit.kind}-${hit.id}`}>
                    <Link
                      href={hit.href}
                      className="flex items-center gap-3 rounded-2xl border border-outline-variant/20 bg-surface p-4 transition-colors hover:bg-surface-container-high"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-container-high text-on-surface-variant">
                        <Icon name={KIND_META[hit.kind].icon} size={20} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-label-md font-semibold text-primary">
                          {hit.title}
                        </span>
                        <span className="block truncate text-label-sm text-on-surface-variant">
                          {hit.subtitle}
                        </span>
                      </span>
                      <Chip tone={KIND_META[hit.kind].tone}>{KIND_META[hit.kind].label}</Chip>
                      <Icon name="chevron_right" className="text-outline" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
