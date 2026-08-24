import type { Metadata } from 'next';
import { requireRole } from '@/lib/auth/session';
import { ExportButton } from '@/components/ui/ExportButton';
import { Card, CardHeader } from '@/components/ui/Card';
import { AreaChart, DistributionBars } from '@/components/ui/Charts';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { StatTile } from '@/components/ui/StatTile';
import {
  analytics,
  cohortOutcomeSeries,
  getInstitution,
  getInstitutions,
  programmeSnapshot,
  scopeOf,
} from '@/lib/db';
import { getSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Institution' };

export default async function InstitutionPage() {
  await requireRole(['institution', 'admin']);

  const { role, user } = await getSession();
  const institution = getInstitution(user.institutionId) ?? getInstitutions()[0]!;
  const { metrics } = institution;
  const delta = metrics.programCompletion - metrics.programCompletionPrev;
  // `programme.view` is also held by `coordinator` and `admin`, not only
  // `institution` — confine the mentorship-health snapshot to the caller's
  // own programme, or an institution lead sees every other programme's
  // pairing counts mixed into their own.
  const snapshot = programmeSnapshot(scopeOf({ role, programmeId: user.programmeId }));
  const peers = getInstitutions().filter((i) => i.id !== institution.id);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Institution Performance"
        description={`Overview for ${institution.name}`}
        eyebrow={
          <>
            <Chip icon="calendar_today">Current academic year</Chip>
            <Chip tone="primary" icon="local_hospital">
              {institution.type === 'hospital' ? 'Teaching hospital' : 'Medical school'}
            </Chip>
          </>
        }
        actions={<ExportButton type="roster" label="Export cohort CSV" />}
      />

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Programme completion"
          value={`${metrics.programCompletion}%`}
          icon="workspace_premium"
          tone="success"
          trend={{ text: `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}% vs last cohort` }}
          caption={`Previous cohort ${metrics.programCompletionPrev}%`}
        />
        <StatTile
          label="Research output"
          value={metrics.publicationsYtd.toLocaleString()}
          icon="menu_book"
          tone="info"
          caption="Total publications YTD"
        />
        <StatTile
          label="Residency match rate"
          value={`${metrics.residencyMatchRate}%`}
          icon="work"
          caption={`First-choice placement ${metrics.firstChoicePlacement}%`}
        />
        <StatTile
          label="Active participants"
          value={(metrics.activeMentors + metrics.activeMentees).toLocaleString()}
          icon="group"
          caption={`${metrics.activeMentors} mentors · ${metrics.activeMentees} mentees`}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Cohort outcomes"
            icon="insights"
            subtitle="Programme completion rate by graduating cohort"
          />
          <AreaChart
            data={cohortOutcomeSeries(institution.id)}
            ariaLabel="Programme completion by cohort"
            valueFormatter={(v) => `${v}%`}
            height={220}
          />
        </Card>

        <Card>
          <CardHeader size="sm" icon="monitor_heart" title="Mentorship health" />
          <div className="flex flex-col items-center gap-4 text-center">
            <ProgressRing
              value={snapshot.averageHealth}
              size={140}
              strokeWidth={10}
              label={`Average mentorship health ${snapshot.averageHealth}`}
            >
              <span className="text-headline-md text-primary">{snapshot.averageHealth}%</span>
              <span className="mt-1 text-label-sm font-normal text-on-surface-variant">
                Average health
              </span>
            </ProgressRing>
            <div className="grid w-full grid-cols-3 gap-2">
              <Metric label="Healthy" value={snapshot.healthy} tone="text-secondary" />
              <Metric label="Tracked" value={snapshot.activePairs} tone="text-primary" />
              <Metric label="At risk" value={snapshot.atRisk} tone="text-error" />
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader size="sm" icon="pie_chart" title="Specialty distribution" />
          <DistributionBars rows={analytics.specialtyDistribution} />
        </Card>

        <Card>
          <CardHeader size="sm" icon="local_hospital" title="Peer institutions" />
          <ul className="flex flex-col gap-4">
            {peers.map((peer) => (
              <li key={peer.id} className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate text-label-md font-semibold text-primary">
                    {peer.shortName}
                  </p>
                  <p className="truncate text-label-sm font-normal text-on-surface-variant">
                    {peer.metrics.activeMentors} mentors · {peer.metrics.publicationsYtd} publications
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-label-md font-semibold text-primary">
                    {peer.metrics.programCompletion}%
                  </p>
                  <p className="text-label-sm font-normal text-on-surface-variant">completion</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function Metric({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-xl bg-surface-container-low p-3">
      <p className={`text-body-lg font-semibold ${tone}`}>{value}</p>
      <p className="text-label-sm font-normal text-on-surface-variant">{label}</p>
    </div>
  );
}
