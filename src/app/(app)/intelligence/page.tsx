import type { Metadata } from 'next';
import { NewProjectForm } from '@/components/research/NewProjectForm';
import { AvatarGroup } from '@/components/ui/Avatar';
import { ExportButton } from '@/components/ui/ExportButton';
import { Card, CardHeader, SectionHeading } from '@/components/ui/Card';
import { Chip, type ChipTone } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { ProgressBar } from '@/components/ui/ProgressRing';
import { StatTile } from '@/components/ui/StatTile';
import {
  getConferences,
  getGrants,
  getPerson,
  getPublications,
  getResearchProjects,
} from '@/lib/db';
import { getSession } from '@/lib/session';
import type { ConferenceStatus, Person, ProjectStage } from '@/lib/types';

export const metadata: Metadata = { title: 'Intelligence Hub' };

const STAGE_TONE: Record<ProjectStage, ChipTone> = {
  'Data Collection': 'info',
  'IRB Pending': 'risk',
  Analysis: 'info',
  Drafting: 'neutral',
  'Under Review': 'primary',
  Published: 'success',
};

const CONFERENCE_TONE: Record<ConferenceStatus, ChipTone> = {
  accepted: 'success',
  'abstract-due': 'risk',
  submitted: 'info',
};

const CONFERENCE_LABEL: Record<ConferenceStatus, string> = {
  accepted: 'Accepted',
  'abstract-due': 'Abstract due',
  submitted: 'Submitted',
};

export default async function IntelligencePage() {
  const { user } = await getSession();

  // Programme personas have no portfolio of their own — show the whole hub.
  const isResearcher = user.role === 'mentee' || user.role === 'mentor';
  const ownerId = isResearcher ? user.id : undefined;

  // Clinicians see what they own *and* what they co-author; staff see everything.
  const projects = ownerId
    ? getResearchProjects().filter(
        (p) => p.ownerId === ownerId || p.coAuthorIds.includes(ownerId),
      )
    : getResearchProjects();
  const publications = ownerId
    ? getPublications().filter((p) => p.ownerId === ownerId || p.coAuthorIds.includes(ownerId))
    : getPublications();
  const grants = getGrants().slice().sort((a, b) => b.matchScore - a.matchScore);
  const conferences = getConferences();
  const citations = publications.reduce((sum, p) => sum + p.citations, 0);
  const bestImpact = publications.reduce((max, p) => Math.max(max, p.impactFactor), 0);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Research Portfolio"
        description="Manage active protocols, track publication impact and discover funding aligned with your clinical trajectory."
        actions={
          <>
            <NewProjectForm ownerId={user.id} />
            <ExportButton type="cv" label="Export CV" />
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Active protocols"
          value={projects.length}
          icon="science"
          caption={`${projects.filter((p) => p.urgent).length} with an imminent deadline`}
        />
        <StatTile
          label="Total citations"
          value={citations}
          icon="menu_book"
          tone="success"
          trend={{ text: '+12% vs last year' }}
        />
        <StatTile
          label="Highest impact factor"
          value={bestImpact.toFixed(1)}
          icon="trending_up"
          tone="info"
          caption={`${publications.length} publications on file`}
        />
        <StatTile
          label="Funding matches"
          value={grants.length}
          icon="workspace_premium"
          caption={`Top match ${grants[0]?.matchScore ?? 0}%`}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          {/* Active protocols */}
          <Card>
            <CardHeader title="Active Protocols" icon="science" />
            {projects.length === 0 ? (
              <EmptyState
                icon="science"
                title="No protocols yet"
                description="Register your first project to start tracking its trajectory."
              />
            ) : (
              <ul className="flex flex-col gap-4">
                {projects.map((project) => {
                  const coAuthors = project.coAuthorIds
                    .map((id) => getPerson(id))
                    .filter((p): p is Person => Boolean(p));
                  return (
                    <li
                      key={project.id}
                      className="rounded-2xl border border-outline-variant/20 bg-surface p-5"
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                        <Chip tone={STAGE_TONE[project.stage]} uppercase>
                          {project.stage}
                        </Chip>
                        <span
                          className={
                            project.urgent
                              ? 'flex items-center gap-1.5 text-label-sm text-error'
                              : 'flex items-center gap-1.5 text-label-sm font-normal text-on-surface-variant'
                          }
                        >
                          <Icon
                            name={project.urgent ? 'priority_high' : 'schedule'}
                            size={16}
                          />
                          {project.deadlineLabel}
                        </span>
                      </div>
                      <h4 className="mb-3 text-body-lg font-semibold text-primary">
                        {project.title}
                      </h4>
                      <div className="flex items-center gap-3">
                        <span className="text-label-sm font-normal text-on-surface-variant">
                          Co-authors
                        </span>
                        <AvatarGroup
                          people={coAuthors.map((p) => ({ id: p.id, name: p.name }))}
                          extra={project.extraAuthors}
                          size="xs"
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {/* Publications */}
          <Card>
            <CardHeader title="Recent Publications" icon="menu_book" />
            {publications.length === 0 ? (
              <EmptyState icon="menu_book" title="No publications yet" />
            ) : (
              <ul className="flex flex-col gap-4">
                {publications.map((pub) => (
                  <li key={pub.id} className="flex items-start gap-4">
                    <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-primary-fixed/30 text-on-primary-fixed-variant">
                      <span className="text-[10px] uppercase tracking-wider">IF</span>
                      <span className="text-body-md font-semibold leading-none">
                        {pub.impactFactor ? pub.impactFactor.toFixed(1) : '—'}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-label-md font-semibold text-primary">{pub.title}</p>
                      <p className="text-label-sm font-normal text-on-surface-variant">
                        {pub.journal} • {pub.date}
                        {pub.citations > 0 && ` • ${pub.citations} citations`}
                      </p>
                    </div>
                    <Chip tone={pub.status === 'published' ? 'success' : 'info'}>
                      {pub.status === 'published' ? 'Published' : 'In review'}
                    </Chip>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          {/* Funding */}
          <Card>
            <SectionHeading
              title="Funding Matches"
              icon="workspace_premium"
              action={<Chip tone="primary" icon="psychology">AI curated</Chip>}
            />
            <ul className="mt-6 flex flex-col gap-4">
              {grants.map((grant) => (
                <li
                  key={grant.id}
                  className="rounded-2xl border border-outline-variant/20 bg-surface p-5"
                >
                  <div className="mb-1 flex items-start justify-between gap-3">
                    <h4 className="text-label-md font-semibold text-primary">{grant.title}</h4>
                    <span className="shrink-0 text-label-md font-semibold text-secondary">
                      {grant.amountLabel}
                    </span>
                  </div>
                  <p className="mb-3 text-label-sm font-normal text-on-surface-variant">
                    {grant.description}
                  </p>
                  <ProgressBar
                    value={grant.matchScore}
                    barClassName="bg-secondary"
                    label={`${grant.title} match score`}
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-label-sm">
                    <span className="flex items-center gap-1 text-secondary">
                      <Icon name="target" size={14} />
                      {grant.matchScore}% match
                    </span>
                    <span
                      className={
                        grant.urgent
                          ? 'flex items-center gap-1 text-error'
                          : 'flex items-center gap-1 font-normal text-on-surface-variant'
                      }
                    >
                      <Icon name="timer" size={14} />
                      {grant.dueLabel}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          {/* Conferences */}
          <Card>
            <CardHeader size="sm" icon="event" title="Upcoming Conferences" />
            <ul className="flex flex-col gap-4">
              {conferences.map((conference) => (
                <li key={conference.id}>
                  <Chip tone={CONFERENCE_TONE[conference.status]}>
                    {CONFERENCE_LABEL[conference.status]} • {conference.dateLabel}
                  </Chip>
                  <p className="mt-2 text-label-md font-semibold text-primary">{conference.name}</p>
                  <p className="text-label-sm font-normal text-on-surface-variant">
                    {conference.location}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-label-sm font-normal text-on-surface-variant">
                    <Icon
                      name={conference.status === 'accepted' ? 'mic' : 'edit_document'}
                      size={14}
                    />
                    {conference.note}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
