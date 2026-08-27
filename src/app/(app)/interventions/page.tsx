import type { Metadata } from 'next';
import { requireRole } from '@/lib/auth/session';
import { InterventionQueue } from '@/components/programme/InterventionQueue';
import { Card, CardHeader } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatTile } from '@/components/ui/StatTile';
import {
  ALL_PROGRAMMES,
  getInterventions,
  getMentorship,
  getPerson,
  programmeSnapshot,
  scopeOf,
} from '@/lib/db';
import { formatDateTime } from '@/lib/format';
import { interventionRows } from '@/lib/queue';
import { getSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Interventions' };

export default async function InterventionsPage() {
  await requireRole(['coordinator', 'admin']);

  const { role, user } = await getSession();
  const scope = scopeOf({ role, programmeId: user.programmeId });

  const rows = interventionRows(scope);
  const snapshot = programmeSnapshot(scope);
  // The raw intervention log has no programme of its own — resolve each
  // entry's mentorship to know whether it is in scope.
  const log = getInterventions()
    .filter((entry) => {
      const mentorship = getMentorship(entry.mentorshipId);
      return mentorship ? scope === ALL_PROGRAMMES || mentorship.programmeId === scope : false;
    })
    .slice()
    .reverse();

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Intervention Queue"
        description="Every active pairing below the 43% health threshold, worst first."
        eyebrow={<Chip tone="risk" icon="priority_high">{rows.length} pairs at risk</Chip>}
      />

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        <StatTile label="At risk" value={rows.length} icon="warning" tone="error" emphasis />
        <StatTile
          label="Interventions logged"
          value={log.length}
          icon="handshake"
          tone="success"
          caption="This session"
        />
        <StatTile
          label="Programme average"
          value={`${snapshot.averageHealth}%`}
          icon="monitor_heart"
          tone="info"
          caption={`${snapshot.activePairs} active pairings`}
        />
      </div>

      <Card>
        <CardHeader title="Pairs needing attention" icon="priority_high" />
        <InterventionQueue rows={rows} canOpenWorkspace={role === 'admin'} />
      </Card>

      <Card>
        <CardHeader size="sm" icon="edit_note" title="Intervention log" />
        {log.length === 0 ? (
          <EmptyState
            icon="edit_note"
            title="Nothing logged yet"
            description="Interventions you record appear here with their timestamp."
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {log.map((entry) => {
              const mentorship = getMentorship(entry.mentorshipId);
              const mentor = mentorship ? getPerson(mentorship.mentorId) : undefined;
              const mentee = mentorship ? getPerson(mentorship.menteeId) : undefined;
              return (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-outline-variant/20 bg-surface p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-label-md font-semibold text-primary">
                      {mentor?.name ?? 'Mentor'} &amp; {mentee?.name ?? 'Mentee'}
                    </p>
                    <p className="truncate text-label-sm font-normal text-on-surface-variant">
                      {entry.note}
                    </p>
                  </div>
                  <span className="text-label-sm font-normal text-on-surface-variant">
                    {formatDateTime(entry.createdAt)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
