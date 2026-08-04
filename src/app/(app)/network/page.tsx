import type { Metadata } from 'next';
import { ConnectionList, type ConnectionRow } from '@/components/network/ConnectionList';
import { Card, CardHeader } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatTile } from '@/components/ui/StatTile';
import { getNetworkConnections, getNetworkEvents, getPerson } from '@/lib/db';
import { compactNumber } from '@/lib/format';
import type { Person } from '@/lib/types';

export const metadata: Metadata = { title: 'Network' };

export default async function NetworkPage() {
  const rows: ConnectionRow[] = getNetworkConnections()
    .map((connection) => ({ connection, person: getPerson(connection.personId) }))
    .filter((row): row is { connection: (typeof row)['connection']; person: Person } =>
      Boolean(row.person),
    );

  const events = getNetworkEvents();
  const connected = rows.filter((r) => r.connection.status === 'connected').length;
  const suggested = rows.filter((r) => r.connection.status === 'suggested').length;
  const pending = rows.filter((r) => r.connection.status === 'pending').length;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Professional Network"
        description="Clinicians, researchers and programme leads aligned with your specialty and global health interests."
      />

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Connections" value={connected} icon="handshake" tone="success" />
        <StatTile
          label="Suggested"
          value={suggested}
          icon="auto_awesome"
          tone="info"
          caption="Curated from your interests and co-authorships"
        />
        <StatTile label="Invitations pending" value={pending} icon="schedule" />
        <StatTile
          label="Events this quarter"
          value={events.length}
          icon="public"
          caption={`${compactNumber(events.reduce((sum, e) => sum + e.attendees, 0))} attendees combined`}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Directory" icon="diversity_3" />
          <ConnectionList rows={rows} />
        </Card>

        <Card>
          <CardHeader size="sm" icon="event" title="Events & forums" />
          <ul className="flex flex-col gap-4">
            {events.map((event) => (
              <li
                key={event.id}
                className="rounded-2xl border border-outline-variant/20 bg-surface p-4"
              >
                <Chip tone="primary">{event.tag}</Chip>
                <p className="mt-2 text-label-md font-semibold text-primary">{event.name}</p>
                <p className="text-label-sm font-normal text-on-surface-variant">
                  {event.location}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-label-sm font-normal text-on-surface-variant">
                  <span className="flex items-center gap-1">
                    <Icon name="schedule" size={14} />
                    {event.dateLabel}
                  </span>
                  <span className="flex items-center gap-1">
                    <Icon name="group" size={14} />
                    {compactNumber(event.attendees)} attending
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
