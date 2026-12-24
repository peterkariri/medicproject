import type { Metadata } from 'next';
import { MentorStatsTable } from '@/components/lms/MentorStatsTable';
import { Card, CardHeader } from '@/components/ui/Card';
import { DonutChart, HBarChart } from '@/components/ui/Charts';
import { EmptyState } from '@/components/ui/Feedback';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatTile } from '@/components/ui/StatTile';
import { requireRole } from '@/lib/auth/session';
import { UNTAGGED, cohortView } from '@/lib/cohorts';
import { scopeOf } from '@/lib/db';
import { TRACKS, getTrackModules, mentorStats, summarise, trackLabel } from '@/lib/lms';

export const metadata: Metadata = { title: 'Mentor stats' };

const TOP = 12;

/**
 * Per-mentor learning-module completion and session attendance, for
 * coordinators (their own programme) and admins (every programme), in the
 * cohort year being shown.
 */
export default async function MentorStatsPage() {
  const auth = await requireRole(['coordinator', 'admin']);
  const mentors = mentorStats(scopeOf({ role: auth.role, programmeId: auth.user.programmeId }));
  const total = summarise(mentors);
  const view = cohortView();
  const year = view && view !== UNTAGGED ? view : null;

  const byCompletion = mentors
    .filter((m) => m.completionPct !== null)
    .sort((a, b) => b.completionPct! - a.completionPct! || a.name.localeCompare(b.name))
    .slice(0, TOP);
  const byAttendance = mentors
    .filter((m) => m.attendance.held + m.attendance.missed > 0)
    .sort((a, b) => b.attendance.held + b.attendance.missed - (a.attendance.held + a.attendance.missed))
    .slice(0, TOP);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={year ? `Mentor stats · ${year}` : 'Mentor stats'}
        description="How each mentor's SYPs are getting through their learning track, and how many sessions they have held."
      />

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Groups started"
          value={`${total.mentorsStarted}/${total.mentors}`}
          caption={TRACKS.map((t) => `${trackLabel(t)}: ${getTrackModules(t).length}`).join(' · ')}
        />
        <StatTile
          label="Module completion"
          value={total.completionPct === null ? '—' : `${total.completionPct}%`}
          tone="success"
          caption={`${total.completed} of ${total.assigned} SYP modules completed`}
        />
        <StatTile
          label="Sessions held"
          value={total.held.toLocaleString()}
          tone="info"
          caption={`of ${total.planned.toLocaleString()} planned · ${total.upcoming} upcoming`}
        />
        <StatTile
          label="Attendance"
          value={total.attendanceRate === null ? '—' : `${total.attendanceRate}%`}
          tone={total.missed > 0 ? 'error' : 'neutral'}
          caption={`${total.missed} missed meeting${total.missed === 1 ? '' : 's'} · ${total.noShowCalls} call${total.noShowCalls === 1 ? '' : 's'} without both`}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader size="sm" icon="donut_large" title="Modules by status" subtitle="Every SYP, every module on their track" />
          {total.assigned === 0 ? (
            <EmptyState icon="school" title="No modules in the tracks yet" />
          ) : (
            <DonutChart
              ariaLabel="Shared modules by status"
              center={`${total.completionPct ?? 0}%`}
              centerCaption="complete"
              slices={[
                { label: 'Completed', value: total.completed, tone: 'primary' },
                { label: 'In progress', value: total.inProgress, tone: 'secondary' },
                { label: 'Locked', value: total.locked, tone: 'outline-variant' },
              ]}
            />
          )}
        </Card>
        <Card>
          <CardHeader size="sm" icon="pie_chart" title="Sessions" subtitle="Held, missed (time passed, no session) and still to come" />
          {total.held + total.missed + total.upcoming === 0 ? (
            <EmptyState icon="event" title="No sessions yet" />
          ) : (
            <DonutChart
              ariaLabel="Sessions held, missed and upcoming"
              center={total.attendanceRate === null ? '—' : `${total.attendanceRate}%`}
              centerCaption="attended"
              slices={[
                { label: 'Held', value: total.held, tone: 'primary' },
                { label: 'Missed', value: total.missed, tone: 'error' },
                { label: 'Upcoming', value: total.upcoming, tone: 'outline-variant' },
              ]}
            />
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            size="sm"
            icon="bar_chart"
            title="Module completion by mentor"
            subtitle={byCompletion.length === TOP ? `Top ${TOP}; every mentor is in the table below` : 'Across each mentor\'s SYPs'}
          />
          {byCompletion.length === 0 ? (
            <EmptyState icon="school" title="No modules in the tracks yet" />
          ) : (
            <HBarChart
              ariaLabel="Module completion by mentor"
              primaryLabel="Completion"
              max={100}
              rows={byCompletion.map((m) => ({ label: m.name, value: m.completionPct!, display: `${m.completionPct}%` }))}
            />
          )}
        </Card>
        <Card>
          <CardHeader
            size="sm"
            icon="bar_chart"
            title="Sessions held and missed by mentor"
            subtitle={byAttendance.length === TOP ? `Top ${TOP} by sessions; every mentor is in the table below` : 'Across their mentees'}
          />
          {byAttendance.length === 0 ? (
            <EmptyState icon="event" title="No sessions recorded yet" />
          ) : (
            <HBarChart
              ariaLabel="Sessions held and missed by mentor"
              primaryLabel="Held"
              secondaryLabel="Missed"
              rows={byAttendance.map((m) => ({ label: m.name, value: m.attendance.held, secondary: m.attendance.missed }))}
            />
          )}
        </Card>
      </div>

      <Card>
        <CardHeader size="sm" icon="table_chart" title="Every mentor" subtitle="Open a mentor to see each mentee" />
        {mentors.length === 0 ? (
          <EmptyState icon="group" title="No mentors in this programme and year" />
        ) : (
          <MentorStatsTable mentors={mentors} />
        )}
      </Card>
    </div>
  );
}
