import type { Metadata } from 'next';
import { requireRole } from '@/lib/auth/session';
import { AddPersonForm } from '@/components/admin/AddPersonForm';
import { Icon } from '@/components/ui/Icon';
import { LinkButton } from '@/components/ui/Button';
import { ApplicationQueue } from '@/components/admin/ApplicationQueue';
import { CohortManager } from '@/components/admin/CohortManager';
import { SiteSettingsEditor } from '@/components/admin/SiteSettingsEditor';
import { loadSiteSettings, siteSettingsReady } from '@/lib/site-settings';
import { cohortOverview, cohortsReady, yearSnapshot } from '@/lib/cohort-admin';
import { YearPanel } from '@/components/admin/YearPanel';
import { ALL_COHORTS, UNTAGGED, activeCohort, cohortView } from '@/lib/cohorts';
import { InquiryInbox } from '@/components/admin/InquiryInbox';
import { InsightCard } from '@/components/dashboard/InsightCard';
import { Card, CardHeader } from '@/components/ui/Card';
import { AreaChart, Sparkline } from '@/components/ui/Charts';
import { Chip } from '@/components/ui/Chip';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatTile } from '@/components/ui/StatTile';
import { analytics, getInsights, programmeSnapshot, ALL_PROGRAMMES } from '@/lib/db';
import { listApplications } from '@/lib/applications';
import { compactNumber } from '@/lib/format';
import { listInquiries } from '@/lib/inquiries';
import { dailyCounts, summarise } from '@/lib/site-events';
import { FAQS } from '@/content/faq';

export const metadata: Metadata = { title: 'Admin' };

/** Readable names for what visitors ask the site assistant about. */
const TOPIC_LABELS: Record<string, string> = {
  apply: 'Applying and dates',
  mentor: 'Becoming a mentor',
  syp: 'Being an SYP',
  time: 'Time commitment',
  dates: 'The cohort calendar',
  match: 'How matching works',
  team: 'The team',
  partners: 'Partners',
  contact: 'Contacting the team',
  socials: 'Social media',
  wmw: 'Women Mentoring Women',
  about: 'About GHMe',
  cost: 'Fees',
  account: 'Signing in',
  blog: 'The blog',
};
const topicLabel = (t: string) =>
  TOPIC_LABELS[t] ?? (t.startsWith('faq:') ? (FAQS.find((f) => `faq:${f.q}` === t)?.q ?? t.slice(4)) : t);

const PAGE_LABELS: Record<string, string> = {
  '/': 'Home',
  '/about': 'About',
  '/programs': 'Programmes',
  '/team': 'Team',
  '/women-mentoring-women': 'Women Mentoring Women',
  '/partnerships': 'Partnerships',
  '/blog': 'Blog',
  '/faq': 'FAQ',
  '/contact': 'Contact',
  '/privacy': 'Privacy',
  '/terms': 'Terms',
};
const pageLabel = (p: string) => PAGE_LABELS[p] ?? (p.startsWith('/blog/') ? `Blog: ${p.slice(6)}` : p);

const shortDay = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export default async function AdminPage() {
  await requireRole(['admin']);

  const stats = analytics.platformStats;
  const snapshot = programmeSnapshot(ALL_PROGRAMMES);
  const insight = getInsights('admin')[0];
  const [pending, inbox, events, cohortsOk, settings, settingsOk] = await Promise.all([
    listApplications('pending'),
    listInquiries(100),
    dailyCounts(30),
    cohortsReady(),
    loadSiteSettings(),
    siteSettingsReady(),
  ]);
  const cohorts = cohortOverview();
  const view = cohortView();
  const yearName = view === UNTAGGED ? null : view;
  const years = cohorts.cohorts.map((c) => c.label);
  const applications = pending.map(
    ({ programmeId: _p, status: _s, reviewedAt: _ra, reviewedBy: _rb, reviewNote: _rn, createdUserId: _cu, ...row }) => row,
  );
  const site = summarise(events.rows, 30);
  const newMessages = inbox.rows.filter((i) => i.status === 'new').length;
  const monthAgo = Date.now() - 30 * 86_400_000;
  const messages30 = inbox.rows.filter((i) => Date.parse(i.createdAt) >= monthAgo).length;
  const answered = site.questions ? Math.round(((site.questions - site.unanswered) / site.questions) * 100) : null;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Admin"
        description="Each mentorship year’s mentors, SYPs and matching, then applications, website messages and analytics."
        eyebrow={
          <Chip tone={snapshot.atRisk === 0 ? 'success' : 'error'} icon="monitor_heart">
            {snapshot.atRisk === 0 ? 'No pairings below threshold' : `${snapshot.atRisk} pairings need intervention`}
          </Chip>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <LinkButton href="/admin/people" size="sm" variant="outline">
              <Icon name="group" size={16} />
              All people
            </LinkButton>
            <AddPersonForm />
          </div>
        }
      />

      {/* The year comes first: every figure and action below it is for the year chosen here. */}
      <YearPanel
        years={years}
        current={activeCohort()?.label ?? null}
        selected={view ?? ALL_COHORTS}
        snapshot={yearSnapshot()}
        untaggedCount={cohorts.untagged.mentors + cohorts.untagged.mentees}
        ready={cohortsOk}
      />

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        <StatTile
          label="Applications waiting"
          value={applications.length}
          icon="assignment_late"
          tone={applications.length ? 'info' : undefined}
          caption="Waiting on an approve-or-decline"
        />
        <StatTile
          label="New website messages"
          value={inbox.ready ? newMessages : '—'}
          icon="inbox"
          tone={newMessages ? 'info' : undefined}
          caption={inbox.ready ? `${messages30} in the last 30 days` : 'Run the inbox migration'}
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
          <Sparkline data={analytics.mauSeries.map((p) => p.value)} ariaLabel="Monthly active users trend" />
        </StatTile>
      </div>

      {/* Before the first year exists, the year panel above is the one place to
          set years up; this card is for later — adding a year, changing the
          current one, closing a finished one. */}
      {cohortsOk && years.length > 0 && (
        <Card>
          <CardHeader
            size="sm"
            icon="calendar_month"
            title="Manage years"
            subtitle="Every year’s mentors, SYPs and pairings are kept. Change the current year, or close one that has finished."
          />
          <div className="mt-4">
            <CohortManager initial={cohorts} ready={cohortsOk} />
          </div>
        </Card>
      )}

      <Card>
        <CardHeader
          size="sm"
          icon="event"
          title="Dates and application forms"
          subtitle="What the website, the FAQ and the site assistant tell people. Changes show at once."
        />
        <div className="mt-4">
          <SiteSettingsEditor initial={settings} ready={settingsOk} />
        </div>
      </Card>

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

      <Card>
        <CardHeader
          size="sm"
          icon="inbox"
          title="Messages from the website"
          subtitle={
            inbox.ready
              ? newMessages === 1
                ? '1 new message from the contact form'
                : `${newMessages} new messages from the contact form`
              : 'The contact form’s inbox'
          }
        />
        <div className="mt-4">
          <InquiryInbox initial={inbox.rows} ready={inbox.ready} />
        </div>
      </Card>

      {/* Website analytics: anonymous counts, no visitor identifiers (see lib/site-events.ts). */}
      <section className="flex flex-col gap-6">
        <div>
          <h2 className="font-display text-[22px] font-bold text-primary">Website, last 30 days</h2>
          <p className="mt-1 text-label-md text-on-surface-variant">
            Counted without cookies or any record of who visited; browsers that ask not to be tracked aren’t counted.
          </p>
        </div>

        {!events.ready ? (
          <Card>
            <p className="text-label-md text-on-surface-variant">
              Analytics start counting once the database has its events table — run{' '}
              <span className="font-mono text-on-surface">20261021120000_add_inquiries_and_site_events.sql</span> in
              the Supabase SQL editor.
            </p>
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
              <StatTile label="Page views" value={site.pageViews.toLocaleString()} icon="visibility" caption="Public pages read" />
              <StatTile
                label="Questions to the assistant"
                value={site.questions.toLocaleString()}
                icon="forum"
                caption={answered === null ? 'None yet' : `${answered}% answered from the site`}
              />
              <StatTile
                label="Contact messages"
                value={inbox.ready ? messages30 : '—'}
                icon="mail"
                caption="Sent through the contact form"
              />
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader title="Page views per day" icon="insights" subtitle="Every public page, all visitors" />
                <AreaChart
                  data={site.viewsByDay.map((d) => ({ label: shortDay(d.date), value: d.value }))}
                  ariaLabel="Page views per day"
                  valueFormatter={(v) => v.toLocaleString()}
                  height={220}
                />
              </Card>
              <Card>
                <CardHeader size="sm" icon="visibility" title="Most-read pages" />
                {site.topPages.length === 0 ? (
                  <p className="text-label-md text-on-surface-variant">No page views counted yet.</p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {site.topPages.map((p) => (
                      <Row key={p.path} label={pageLabel(p.path)} value={p.views.toLocaleString()} />
                    ))}
                  </ul>
                )}
              </Card>
            </div>

            <Card>
              <CardHeader
                size="sm"
                icon="forum"
                title="What visitors ask the assistant"
                subtitle={
                  site.unanswered
                    ? `${site.unanswered} ${site.unanswered === 1 ? 'question' : 'questions'} the site couldn’t answer — worth an FAQ entry`
                    : 'Topics only; the questions themselves are never stored'
                }
              />
              {site.topTopics.length === 0 ? (
                <p className="text-label-md text-on-surface-variant">No questions yet.</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {site.topTopics.map((t) => (
                    <Row key={t.topic} label={topicLabel(t.topic)} value={t.count.toLocaleString()} />
                  ))}
                </ul>
              )}
            </Card>
          </>
        )}
      </section>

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
            <Row label={yearName ? `Mentors in ${yearName}` : 'Mentors'} value={snapshot.mentors} />
            <Row label={yearName ? `SYPs in ${yearName}` : 'SYPs'} value={snapshot.mentees} />
          </ul>
        </Card>
      </div>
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
