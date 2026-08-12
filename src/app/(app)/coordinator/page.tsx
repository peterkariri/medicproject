import type { Metadata } from 'next';
import { requireRole } from '@/lib/auth/session';
import { InsightCard } from '@/components/dashboard/InsightCard';
import { InterventionQueue } from '@/components/programme/InterventionQueue';
import { Avatar } from '@/components/ui/Avatar';
import { LinkButton } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { BarChart, DistributionBars } from '@/components/ui/Charts';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { ExportButton } from '@/components/ui/ExportButton';
import { StatTile } from '@/components/ui/StatTile';
import { CampaignPanel } from '@/components/programme/CampaignPanel';
import {
  analytics,
  getCampaigns,
  getInsights,
  getMentorships,
  getPeopleByRole,
  getPerson,
  programmeSnapshot,
  ALL_PROGRAMMES,
} from '@/lib/db';
import { activeLoad } from '@/lib/matching';
import { interventionRows } from '@/lib/queue';

export const metadata: Metadata = { title: 'Coordinator' };

export default async function CoordinatorPage() {
  await requireRole(['coordinator', 'admin']);

  const snapshot = programmeSnapshot(ALL_PROGRAMMES);
  const programme = analytics.programmeStats;
  const rows = interventionRows(ALL_PROGRAMMES);
  const insight = getInsights('coordinator')[0];
  const mentorships = getMentorships(ALL_PROGRAMMES);
  const campaigns = getCampaigns().map((c) => ({
    ...c,
    createdByName: getPerson(c.createdBy)?.name ?? 'Programme office',
  }));

  const topMentors = getPeopleByRole(ALL_PROGRAMMES, 'mentor')
    .slice()
    .sort((a, b) => (b.impactScore ?? 0) - (a.impactScore ?? 0))
    .slice(0, 3)
    .map((mentor) => ({ mentor, load: activeLoad(mentor.id, mentorships) }));

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Programme Coordinator Overview"
        description="Monitor programme health, manage at-risk mentorship pairs and act on AI insights to reduce dropout."
        actions={<ExportButton type="programme" />}
      />

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Total mentors"
          value={programme.totalMentors.toLocaleString()}
          icon="group"
          caption={`${programme.startedThisMonth} pairing${
            programme.startedThisMonth === 1 ? '' : 's'
          } started this month`}
        />
        <StatTile
          label="Active mentorships"
          value={programme.activeMentorships.toLocaleString()}
          icon="handshake"
          tone="success"
          trend={{
            text: `${programme.engagementRate}% active in last 30 days`,
            icon: 'check_circle',
          }}
        />
        <StatTile
          label="Dropout risk"
          value={rows.length}
          icon="warning"
          tone="error"
          emphasis
          caption="High-risk pairs requiring intervention"
          action={
            <LinkButton href="/interventions" size="sm" variant="danger">
              Review all
            </LinkButton>
          }
        />
        <StatTile
          label="Average health"
          value={`${snapshot.averageHealth}%`}
          icon="monitor_heart"
          tone="info"
          caption={`${snapshot.healthy} healthy of ${snapshot.activePairs} tracked pairs`}
        />
      </div>

      {insight && <InsightCard insight={insight} href="#campaigns" />}

      <Card>
        <CardHeader
          title="Intervention Queue"
          icon="priority_high"
          subtitle="Pairs with a health score below the 43% threshold"
          action={
            <LinkButton href="/interventions" size="sm" variant="outline">
              View all ({rows.length})
            </LinkButton>
          }
        />
        <InterventionQueue rows={rows.slice(0, 3)} />
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader size="sm" icon="trophy" title="Top Impact Mentors" />
          <ol className="flex flex-col gap-4">
            {topMentors.map(({ mentor, load }, index) => (
              <li key={mentor.id} className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-fixed/40 text-label-sm text-on-surface-variant">
                  {index + 1}
                </span>
                <Avatar name={mentor.name} id={mentor.id} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-label-md font-semibold text-primary">{mentor.name}</p>
                  <p className="truncate text-label-sm font-normal text-on-surface-variant">
                    {mentor.specialty} • {load} active
                  </p>
                </div>
                <span className="text-label-md font-semibold text-secondary">
                  {mentor.impactScore ?? 0}%
                </span>
              </li>
            ))}
          </ol>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            size="sm"
            icon="insights"
            title="Engagement Trends"
            subtitle="Monthly interaction volume"
          />
          <BarChart
            data={analytics.engagementSeries}
            primaryLabel="Mentorship sessions"
            secondaryLabel="Messages exchanged"
            ariaLabel="Monthly engagement volume"
            valueFormatter={(v) => v.toLocaleString()}
          />
        </Card>
      </div>

      <Card>
        <CardHeader size="sm" icon="pie_chart" title="Specialty Distribution" />
        <DistributionBars rows={analytics.specialtyDistribution} />
      </Card>

      <div id="campaigns">
        <CampaignPanel initialCampaigns={campaigns} />
      </div>
    </div>
  );
}
