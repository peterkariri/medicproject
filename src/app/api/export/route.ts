import { guard } from '@/lib/api-auth';
import {
  getCompetencies,
  getMentorships,
  getMilestones,
  getPerson,
  getPublications,
  getResearchProjects,
  programmeSnapshot,
  scopeOf,
} from '@/lib/db';
import { computeHealth, riskSummary } from '@/lib/health';
import { withStore } from '@/lib/api-scope';

/**
 * GET /api/export?type=programme|cv|roster
 *
 * Returns a real CSV download built from live state, so the "Export" buttons
 * across the consoles produce a file rather than a toast.
 */

const escape = (value: string | number) => {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const toCsv = (rows: (string | number)[][]) =>
  rows.map((row) => row.map(escape).join(',')).join('\n');

export const GET = withStore(async (request: Request) => {
  const type = new URL(request.url).searchParams.get('type') ?? 'programme';

  // `cv` is the caller's own record; `roster` and `programme` are the whole
  // population — names, health scores and risk flags for every pairing — so
  // they are programme-staff only. Without this split any signed-in mentee
  // could download the entire cohort.
  const auth = await guard(type === 'cv' ? undefined : 'programme.view');
  if (!auth.ok) return auth.response;

  // `programme.view` is also held by `coordinator` and `institution`, not
  // only `admin` — confine the roster/programme exports to the caller's own
  // programme, or a coordinator in one programme could download every other
  // programme's pairing roster too.
  const scope = scopeOf({ role: auth.auth.role, programmeId: auth.auth.user.programmeId });
  const stamp = new Date().toISOString().slice(0, 10);

  let filename = `ghmp-${type}-${stamp}.csv`;
  let rows: (string | number)[][];

  if (type === 'cv') {
    const person = auth.auth.user;
    const milestones = getMilestones(person.id);
    const competencies = getCompetencies(person.id);
    const publications = getPublications().filter(
      (p) => p.ownerId === person.id || p.coAuthorIds.includes(person.id),
    );
    const projects = getResearchProjects().filter(
      (p) => p.ownerId === person.id || p.coAuthorIds.includes(person.id),
    );

    rows = [
      ['Section', 'Item', 'Detail', 'Status'],
      ['Profile', person.name, `${person.title} · ${person.specialty}`, person.stage],
      ...milestones.map((m) => ['Milestone', m.title, m.period, `${m.status} (${m.progress}%)`]),
      ...competencies.map((c) => ['Competency', c.label, c.note, `${c.value}${c.unit}`]),
      ...projects.map((p) => ['Research', p.title, p.deadlineLabel, p.stage]),
      ...publications.map((p) => [
        'Publication',
        p.title,
        `${p.journal} · ${p.date}`,
        `IF ${p.impactFactor} · ${p.citations} citations`,
      ]),
    ];
    filename = `${person.name.replace(/\W+/g, '-').toLowerCase()}-cv-${stamp}.csv`;
  } else if (type === 'roster') {
    rows = [
      ['Mentor', 'Mentee', 'Track', 'Status', 'Sessions', 'Goals', 'Health', 'Band'],
      ...getMentorships(scope).map((m) => {
        const health = computeHealth(m);
        return [
          getPerson(m.mentorId)?.name ?? m.mentorId,
          getPerson(m.menteeId)?.name ?? m.menteeId,
          m.track,
          m.status,
          `${m.sessionsCompleted}/${m.sessionsPlanned}`,
          `${m.goalsCompleted}/${m.goalsTotal}`,
          health.score,
          health.label,
        ];
      }),
    ];
  } else {
    const snapshot = programmeSnapshot(scope);
    rows = [
      ['Metric', 'Value'],
      ['Active pairings', snapshot.activePairs],
      ['Healthy', snapshot.healthy],
      ['At risk', snapshot.atRisk],
      ['Average health', `${snapshot.averageHealth}%`],
      ['Mentors', snapshot.mentors],
      ['Mentees', snapshot.mentees],
      [],
      ['Mentor', 'Mentee', 'Track', 'Health', 'Risk'],
      ...getMentorships(scope)
        .filter((m) => m.status === 'active')
        .map((m) => {
          const health = computeHealth(m);
          return [
            getPerson(m.mentorId)?.name ?? m.mentorId,
            getPerson(m.menteeId)?.name ?? m.menteeId,
            m.track,
            health.score,
            health.band === 'at-risk' ? riskSummary(m, health) : '',
          ];
        }),
    ];
  }

  return new Response(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
});
