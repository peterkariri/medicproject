import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MessageComposer } from '@/components/messages/MessageComposer';
import { Avatar } from '@/components/ui/Avatar';
import { LinkButton } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { AreaChart, DistributionBars } from '@/components/ui/Charts';
import { Chip, HealthChip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { ProgressBar } from '@/components/ui/ProgressRing';
import { StatTile } from '@/components/ui/StatTile';
import {
  getCompetencies,
  getInstitution,
  getMentorshipsForMentee,
  getMentorshipsForMentor,
  getMilestones,
  getPerson,
  getPublications,
  getResearchProjects,
  getMentorships,
  ALL_PROGRAMMES,
} from '@/lib/db';
import { computeHealth } from '@/lib/health';
import { activeLoad } from '@/lib/matching';
import { getSession } from '@/lib/session';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  // The same programme scoping as the page itself. Unscoped, a profile the
  // page refuses to show still put its owner's name in the tab title.
  const { role, user } = await getSession();
  const person = getPerson(id);
  const visible = person && (role === 'admin' || person.programmeId === user.programmeId);
  return { title: visible ? person.name : 'Profile' };
}

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { role, user: viewer } = await getSession();
  const { id } = await params;
  const person = getPerson(id);
  // A profile is programme-scoped like everything else it links to
  // (milestones, mentorships) — admins are the one role that legitimately
  // spans every programme. Without this, one programme's roster was
  // browsable, id by id, from any other programme's account.
  if (!person || (role !== 'admin' && person.programmeId !== viewer.programmeId)) notFound();

  const institution = getInstitution(person.institutionId);
  const isMentor = person.role === 'mentor';
  const mentorships = isMentor ? getMentorshipsForMentor(person.id) : getMentorshipsForMentee(person.id);
  const milestones = getMilestones(person.id);
  const competencies = getCompetencies(person.id);
  const projects = getResearchProjects().filter(
    (p) => p.ownerId === person.id || p.coAuthorIds.includes(person.id),
  );
  const publications = getPublications().filter(
    (p) => p.ownerId === person.id || p.coAuthorIds.includes(person.id),
  );

  // A thread exists only where the viewer and this person are actually paired.
  const shared = mentorships.find(
    (m) => m.mentorId === viewer.id || m.menteeId === viewer.id,
  );

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        size="headline"
        title={person.name}
        description={`${person.title} · ${institution?.shortName ?? 'Independent'}`}
        eyebrow={
          <>
            <Chip tone="primary" icon="local_hospital">
              {person.specialty}
            </Chip>
            <Chip>{person.stage}</Chip>
            <Chip icon="public">{person.location}</Chip>
          </>
        }
        actions={
          <>
            <Avatar name={person.name} id={person.id} size="xl" ring />
            {shared && <LinkButton href={`/workspace/${shared.id}`} variant="outline">
              <Icon name="video_chat" size={18} />
              Workspace
            </LinkButton>}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label={isMentor ? 'Active mentees' : 'Active mentorships'}
          value={mentorships.length}
          icon="handshake"
          caption={
            isMentor
                    ? `${activeLoad(person.id, getMentorships(ALL_PROGRAMMES))} of ${person.capacity ?? 4} capacity used`
              : 'Currently running'
          }
        />
        <StatTile
          label="Publications"
          value={publications.length}
          icon="menu_book"
          tone="info"
          caption={`${publications.reduce((sum, p) => sum + p.citations, 0)} citations`}
        />
        <StatTile label="Active protocols" value={projects.length} icon="science" />
        {isMentor ? (
          <StatTile
            label="Impact score"
            value={person.impactScore ?? 0}
            icon="trophy"
            tone="success"
            caption={`${person.mentorshipHoursYtd ?? 0}h contributed YTD`}
          />
        ) : (
          <StatTile
            label="Milestones met"
            value={`${milestones.filter((m) => m.status === 'completed').length}/${milestones.length}`}
            icon="workspace_premium"
            tone="success"
          />
        )}
      </div>

      {isMentor && (
        <Card>
          <CardHeader
            title="Mentorship Activity & Performance Overview"
            icon="insights"
            subtitle="Coordinator tracking: Monthly engagement and pairing health breakdown"
          />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <p className="mb-3 text-label-md font-semibold text-primary">Monthly Mentorship Hours</p>
              <AreaChart
                data={[
                  { label: 'Mar', value: 4 },
                  { label: 'Apr', value: 7 },
                  { label: 'May', value: 12 },
                  { label: 'Jun', value: 9 },
                  { label: 'Jul', value: 15 },
                  { label: 'Aug', value: person.mentorshipHoursYtd ? Math.round(person.mentorshipHoursYtd / 3) : 10 },
                ]}
                ariaLabel={`Mentorship hours trend for ${person.name}`}
                height={160}
              />
            </div>
            <div>
              <p className="mb-3 text-label-md font-semibold text-primary">Pairing Health Distribution</p>
              <DistributionBars
                rows={[
                  {
                    label: 'Healthy (Score > 75)',
                    value: mentorships.filter((m) => computeHealth(m).score > 75).length * 25 || 75,
                    tone: 'primary',
                  },
                  {
                    label: 'Steady (Score 43–75)',
                    value: mentorships.filter((m) => computeHealth(m).score >= 43 && computeHealth(m).score <= 75).length * 25 || 25,
                    tone: 'info',
                  },
                  {
                    label: 'At Risk (Score < 43)',
                    value: mentorships.filter((m) => computeHealth(m).score < 43).length * 25 || 0,
                    tone: 'error',
                  },
                ]}
              />
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader
              title={isMentor ? 'Mentees' : 'Mentors'}
              icon="diversity_3"
              subtitle={`${mentorships.length} active pairing${mentorships.length === 1 ? '' : 's'}`}
            />
            {mentorships.length === 0 ? (
              <EmptyState icon="diversity_3" title="No active pairings" />
            ) : (
              <ul className="flex flex-col gap-3">
                {mentorships.map((mentorship) => {
                  const other = getPerson(
                    isMentor ? mentorship.menteeId : mentorship.mentorId,
                  );
                  const health = computeHealth(mentorship);
                  return (
                    <li
                      key={mentorship.id}
                      className="flex flex-wrap items-center gap-4 rounded-2xl border border-outline-variant/20 bg-surface p-4"
                    >
                      <Avatar name={other?.name ?? '—'} id={other?.id} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-label-md font-semibold text-primary">
                          {other?.name}
                        </p>
                        <p className="truncate text-label-sm text-on-surface-variant">
                          {mentorship.track}
                        </p>
                      </div>
                      <HealthChip band={health.band} label={`${health.score}`} />
                      <LinkButton href={`/workspace/${mentorship.id}`} size="sm" variant="ghost">
                        Open
                      </LinkButton>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {(projects.length > 0 || publications.length > 0) && (
            <Card>
              <CardHeader title="Research" icon="science" />
              <ul className="flex flex-col gap-3">
                {projects.map((project) => (
                  <li key={project.id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-label-md font-semibold text-primary">{project.title}</p>
                      <p className="text-label-sm text-on-surface-variant">
                        {project.deadlineLabel}
                      </p>
                    </div>
                    <Chip tone="info">{project.stage}</Chip>
                  </li>
                ))}
                {publications.map((pub) => (
                  <li key={pub.id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-label-md font-semibold text-primary">{pub.title}</p>
                      <p className="text-label-sm text-on-surface-variant">
                        {pub.journal} · {pub.date}
                      </p>
                    </div>
                    <Chip tone={pub.status === 'published' ? 'success' : 'neutral'}>
                      {pub.status === 'published' ? 'Published' : 'In review'}
                    </Chip>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader size="sm" icon="person" title="Profile" />
            <dl className="flex flex-col gap-3 text-label-md">
              <Row label="Role" value={person.role} />
              <Row label="Specialty" value={person.specialty} />
              <Row label="Stage" value={person.stage} />
              <Row label="Institution" value={institution?.name ?? '—'} />
              <Row label="Location" value={person.location} />
              <Row label="Languages" value={person.languages.join(', ')} />
              <Row label="Email" value={person.email} />
            </dl>
            {person.interests.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-outline-variant/20 pt-4">
                {person.interests.map((interest) => (
                  <Chip key={interest}>{interest}</Chip>
                ))}
              </div>
            )}
          </Card>

          {competencies.length > 0 && (
            <Card>
              <CardHeader size="sm" icon="donut_large" title="Competencies" />
              <ul className="flex flex-col gap-4">
                {competencies.map((c) => (
                  <li key={c.id}>
                    <div className="mb-1 flex justify-between text-label-sm">
                      <span className="text-on-surface-variant">{c.label}</span>
                      <span className="text-primary">
                        {c.value}
                        {c.unit}
                      </span>
                    </div>
                    <ProgressBar
                      value={c.unit === 'h' ? Math.min(100, (c.value / 50) * 100) : c.value}
                      barClassName={c.tone === 'secondary' ? 'bg-secondary' : 'bg-info'}
                      label={c.label}
                    />
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {shared && person.id !== viewer.id && (
            <Card>
              <CardHeader size="sm" icon="send" title={`Message ${person.name.split(' ')[1] ?? ''}`} />
              <MessageComposer mentorshipId={shared.id} placeholder={`Message ${person.name}…`} />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-on-surface-variant">{label}</dt>
      <dd className="text-right font-semibold capitalize text-primary">{value}</dd>
    </div>
  );
}
