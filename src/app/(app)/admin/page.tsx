import type { Metadata } from 'next';
import { requireRole } from '@/lib/auth/session';
import { AddPersonForm } from '@/components/admin/AddPersonForm';
import { ApplicantImportActions } from '@/components/admin/ApplicantImportActions';
import { ApplicationQueue } from '@/components/admin/ApplicationQueue';
import { InsightCard } from '@/components/dashboard/InsightCard';
import { Card, CardHeader } from '@/components/ui/Card';
import { AreaChart, Sparkline } from '@/components/ui/Charts';
import { Chip } from '@/components/ui/Chip';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatTile } from '@/components/ui/StatTile';
import { analytics, getInsights, getInstitutions, programmeSnapshot, ALL_PROGRAMMES } from '@/lib/db';
import { listApplications } from '@/lib/applications';
import { compactNumber } from '@/lib/format';

export const metadata: Metadata = { title: 'System Health' };

export default async function AdminPage() {
  await requireRole(['admin']);

  const stats = analytics.platformStats;
  const snapshot = programmeSnapshot(ALL_PROGRAMMES);
  const institutions = getInstitutions();
  const insight = getInsights('admin')[0];
  // The password hash stays server-side — the queue has no use for it.
  const applications = (await listApplications('pending')).map(
    ({ passwordHash: _ignored, programmeId: _p, status: _s, reviewedAt: _ra, reviewedBy: _rb, reviewNote: _rn, createdUserId: _cu, ...row }) => row,
  );

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="System Health & Management"
        description="Platform-wide usage, institutional coverage and mentorship integrity."
        eyebrow={
          <Chip tone={snapshot.atRisk === 0 ? 'success' : 'error'} icon="monitor_heart">
            {snapshot.atRisk === 0
              ? 'No pairings below threshold'
              : `${snapshot.atRisk} pairings need intervention`}
          </Chip>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ApplicantImportActions />
            <AddPersonForm />
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Total platform users"
          value={stats.totalUsers.toLocaleString()}
          icon="group"
          caption={`${stats.mentors.toLocaleString()} mentors · ${stats.mentees.toLocaleString()} mentees · ${stats.staff.toLocaleString()} staff`}
        />
        <StatTile
          label="Active institutions"
          value={stats.activeInstitutions}
          icon="local_hospital"
          tone="info"
          caption={`${stats.hospitals} hospitals · ${stats.medSchools} medical schools`}
        />
        <StatTile
          label="Monthly active users"
          value={compactNumber(stats.mau)}
          icon="trending_up"
          tone="success"
          {...(stats.mauGrowth === null
            ? {}
            : { trend: { text: `${stats.mauGrowth >= 0 ? '+' : ''}${stats.mauGrowth}%` } })}
        >
          <Sparkline
            data={analytics.mauSeries.map((p) => p.value)}
            ariaLabel="Monthly active users trend"
          />
        </StatTile>
        <StatTile
          label="Sessions held"
          value={stats.sessionsHeld.toLocaleString()}
          icon="video_chat"
          caption={`${stats.messagesExchanged.toLocaleString()} messages exchanged`}
        />
      </div>

      <Card>
        <CardHeader
          size="sm"
          icon="group"
          title="Account applications"
          subtitle={
            applications.length === 1
              ? '1 person is waiting on a decision'
              : `${applications.length} people are waiting on a decision`
          }
        />
        <div className="mt-4">
          <ApplicationQueue rows={applications} />
        </div>
      </Card>

      {insight && <InsightCard insight={insight} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Monthly active users"
            icon="insights"
            subtitle="Distinct people active each month, rolling six months"
          />
          <AreaChart
            data={analytics.mauSeries}
            ariaLabel="Monthly active users"
            valueFormatter={(v) => v.toLocaleString()}
            height={220}
          />
        </Card>

        <Card>
          <CardHeader size="sm" icon="monitor_heart" title="Mentorship integrity" />
          <ul className="flex flex-col gap-4">
            <Row label="Tracked pairings" value={snapshot.activePairs} />
            <Row label="Healthy" value={snapshot.healthy} tone="text-secondary" />
            <Row label="At risk" value={snapshot.atRisk} tone="text-error" />
            <Row label="Average health" value={`${snapshot.averageHealth}%`} />
            <Row label="Mentors on platform" value={snapshot.mentors} />
            <Row label="Mentees on platform" value={snapshot.mentees} />
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader size="sm" icon="local_hospital" title="Institutions" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] border-collapse text-left">
            <thead>
              <tr className="border-b border-outline-variant/30 text-label-sm uppercase tracking-wider text-on-surface-variant">
                <th className="py-3 pr-4 font-semibold">Institution</th>
                <th className="py-3 pr-4 font-semibold">Type</th>
                <th className="py-3 pr-4 font-semibold">Mentors</th>
                <th className="py-3 pr-4 font-semibold">Mentees</th>
                <th className="py-3 pr-4 font-semibold">Completion</th>
                <th className="py-3 font-semibold">Match rate</th>
              </tr>
            </thead>
            <tbody>
              {institutions.map((institution) => (
                <tr
                  key={institution.id}
                  className="border-b border-outline-variant/20 text-label-md text-on-surface"
                >
                  <td className="py-3 pr-4 font-semibold text-primary">{institution.name}</td>
                  <td className="py-3 pr-4 font-normal text-on-surface-variant">
                    {institution.type === 'hospital' ? 'Hospital' : 'Medical school'}
                  </td>
                  <td className="py-3 pr-4">{institution.metrics.activeMentors}</td>
                  <td className="py-3 pr-4">{institution.metrics.activeMentees}</td>
                  <td className="py-3 pr-4">{institution.metrics.programCompletion}%</td>
                  <td className="py-3">{institution.metrics.residencyMatchRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function Row({
  label,
  value,
  tone = 'text-primary',
}: {
  label: string;
  value: string | number;
  tone?: string;
}) {
  return (
    <li className="flex items-center justify-between gap-4">
      <span className="text-label-md font-normal text-on-surface-variant">{label}</span>
      <span className={`text-label-md font-semibold ${tone}`}>{value}</span>
    </li>
  );
}
