import type { Metadata } from 'next';
import { ArchiveBrowser } from '@/components/archive/ArchiveBrowser';
import { Card, CardHeader } from '@/components/ui/Card';
import { Chip, type ChipTone } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import type { IconName } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { getArchiveEntries } from '@/lib/db';
import { getSession } from '@/lib/session';
import type { ArchiveEntry } from '@/lib/types';

export const metadata: Metadata = { title: 'Archive' };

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

export default async function ArchivePage() {
  await getSession();

  const entries = getArchiveEntries()
    .slice()
    .sort((a, b) => new Date(b.closedAt).getTime() - new Date(a.closedAt).getTime());

  const kinds = Array.from(new Set(entries.map((e) => e.kind)));

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Archive"
        description="Completed mentorships, closed projects, archived sessions and past programme reports."
        eyebrow={
          <>
            {kinds.map((kind) => (
              <Chip key={kind} tone={KIND_TONE[kind]} icon={KIND_ICON[kind]}>
                {entries.filter((e) => e.kind === kind).length} {kind}
              </Chip>
            ))}
          </>
        }
      />

      <Card>
        <CardHeader title="Archived records" icon="inventory_2" />
        {entries.length === 0 ? (
          <EmptyState icon="inventory_2" title="Nothing archived yet" />
        ) : (
          <ArchiveBrowser entries={entries} />
        )}
      </Card>
    </div>
  );
}
