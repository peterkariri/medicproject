import * as seed from './seed';
import { categoryOf, type PersonCategory } from './categories';
import * as analyticsSource from './analytics';
import { computeHealth } from './health';
import { safeJoinUrl } from './meeting-links';
import { DEFAULT_POLICY, activeLoad, recommendationRank, scoreMatch } from './matching';
import { nextId, store, resetStore } from './data/store';
import { UNTAGGED, cohortView, mentorshipCohort, mentorshipInCohort, personInCohort } from './cohorts';
import {
  persistDelete,
  persistInsert,
  persistInsertIfAbsent,
  persistInsertTolerant,
  persistUpdate,
  persistUpdateTolerant,
  persistUpdateMany,
} from './data/persist';
import type { ProfilePatch } from './profile';
import { TABLES } from './supabase';
import type {
  ActionItem,
  AgendaItem,
  ArchiveEntry,
  CallAttendance,
  CallSession,
  Campaign,
  Competency,
  Conference,
  Goal,
  GoalStatus,
  Grant,
  Insight,
  Institution,
  MatchDecision,
  MatchDecisionType,
  MatchingPolicy,
  Meeting,
  Mentorship,
  Message,
  Milestone,
  NetworkConnection,
  NetworkEvent,
  Notification,
  Person,
  Publication,
  ResearchProject,
  Role,
  Specialty,
  SupportArticle,
  SupportTicket,
  Workspace,
} from './types';

/* -------------------------------------------------------------------------- */
/* People                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Reads every programme at once.
 *
 * Only two callers are entitled to it: the platform admin console, and the
 * public marketing page which reports platform-wide totals to nobody in
 * particular. Everything else must pass a real programme id — `grep` for this
 * constant to audit who sees across the tenant boundary.
 */
export const ALL_PROGRAMMES = '*all-programmes*';

/** A programme id, or {@link ALL_PROGRAMMES}. */
export type ProgrammeScope = string;

const inScope = (scope: ProgrammeScope, programmeId: string) =>
  scope === ALL_PROGRAMMES || scope === programmeId;

/**
 * The programme a signed-in viewer reads within.
 *
 * Platform admins are the one role that legitimately spans tenants. When an
 * admin is previewing another console this is handed the *previewed* person,
 * so the preview shows that programme rather than everything at once.
 */
export const scopeOf = (viewer: { role: Role; programmeId: string }): ProgrammeScope =>
  viewer.role === 'admin' ? ALL_PROGRAMMES : viewer.programmeId;

/*
 * Roster getters show the cohort the viewer is looking at (see
 * `@/lib/cohorts`); `getPerson` and the per-person getters do not, so someone
 * from an earlier year can still open their own pairing.
 */
/**
 * The programme an action by this user belongs to: their own, or — for an
 * admin who has none, as on the live site — the one the platform's mentors
 * and SYPs are in. Without this an admin's upload saved people under no
 * programme, missed people already on the platform, and an admin's Match
 * looked in "no programme" and paired nobody.
 */
export function homeProgramme(user: { programmeId?: string | null }): string {
  if (user.programmeId) return user.programmeId;
  const counts = new Map<string, number>();
  for (const p of store.people) {
    if ((p.role === 'mentor' || p.role === 'mentee') && p.programmeId) {
      counts.set(p.programmeId, (counts.get(p.programmeId) ?? 0) + 1);
    }
  }
  const top = [...counts].sort((a, b) => b[1] - a[1])[0];
  return top?.[0] ?? store.programmes[0]?.id ?? seed.DEMO_PROGRAMME_ID;
}

export const getPeople = (scope: ProgrammeScope) =>
  store.people.filter((p) => inScope(scope, p.programmeId) && personInCohort(p));
export const getPerson = (id: string) => store.people.find((p) => p.id === id);
export const getPeopleByRole = (scope: ProgrammeScope, role: Role) =>
  store.people.filter((p) => p.role === role && inScope(scope, p.programmeId) && personInCohort(p));

/** Whether anyone holds this role, in any programme or cohort. */
export const roleHasPeople = (role: Role) => store.people.some((p) => p.role === role);

/** Records a distribution step assigned to this coordinator — ownership, not a visibility filter. */
export const getPeopleAssignedTo = (scope: ProgrammeScope, coordinatorId: string) =>
  store.people.filter(
    (p) => p.assignedCoordinatorId === coordinatorId && inScope(scope, p.programmeId) && personInCohort(p),
  );

export function requirePerson(id: string): Person {
  const person = getPerson(id);
  if (!person) throw new Error(`Unknown person: ${id}`);
  return person;
}

/** Creates the domain profile that backs a newly registered account. */
const DEFAULT_TITLE: Record<Role, string> = {
  mentor: 'Mentor',
  mentee: 'Student or young professional',
  coordinator: 'Programme coordinator',
  institution: 'Partner institution',
  admin: 'Administrator',
};

export async function createPerson(input: {
  name: string;
  role: Role;
  /** The programme this account joins — see {@link Programme}. */
  programmeId: string;
  title?: string;
  specialty?: Person['specialty'];
  stage?: string;
  institutionId?: string;
  location?: string;
  languages?: string[];
  interests?: string[];
  email: string;
  /** Set by the caller when a distribution step has already picked one — see `distributeEqually()`. */
  assignedCoordinatorId?: string;
  /** Mentors only — defaults to 4 when omitted, never overrides a value the caller actually supplied. */
  capacity?: number;
  impactScore?: number;
  mentorshipHoursYtd?: number;
  /** Cohort years — see `Person.cohorts`. */
  cohorts?: string[];
  /** General or WMW — see `Person.category`. */
  category?: PersonCategory;
}): Promise<Person> {
  const person: Person = {
    id: nextId('p'),
    name: input.name,
    role: input.role,
    programmeId: input.programmeId,
    // Neutral defaults for a field the application form didn't ask. These
    // were "Attending Physician", "Clinician", "Internal Medicine" and
    // "PGY-1" — a hospital residency's vocabulary, which labelled every
    // imported public-health student a clinician in their first residency
    // year. The person can correct theirs from Settings → Profile.
    title: input.title?.trim() || DEFAULT_TITLE[input.role],
    specialty: input.specialty ?? 'Global Health',
    stage: input.stage?.trim() || '—',
    // Only a real institution on the platform; otherwise none. A spreadsheet's
    // institution column holds a name, not an id, and the database refuses an
    // id that isn't in its institutions table — which made every upload fail.
    institutionId: resolveInstitutionId(input.institutionId),
    location: input.location?.trim() || 'Remote',
    languages: input.languages?.length ? input.languages : ['English'],
    interests: input.interests ?? [],
    email: input.email,
    appliedAt: new Date().toISOString(),
    ...(input.cohorts?.length ? { cohorts: input.cohorts } : {}),
    ...(input.category ? { category: input.category } : {}),
    ...(input.assignedCoordinatorId ? { assignedCoordinatorId: input.assignedCoordinatorId } : {}),
    // A caller-supplied value (e.g. a CSV row's parsed capacity) always wins;
    // these are fallbacks for the signup path, which never sets them.
    ...(input.role === 'mentor'
      ? {
          capacity: input.capacity ?? 4,
          impactScore: input.impactScore ?? 70,
          mentorshipHoursYtd: input.mentorshipHoursYtd ?? 0,
        }
      : {}),
  };
  store.people.push(person);
  try {
    // No institution is stored as null, which the foreign key allows.
    const row = { ...person, institutionId: person.institutionId || null };
    const { dropped } = await persistInsertTolerant(TABLES.people, row, ['programmeId', 'cohorts', 'category']);
    if (dropped.length) {
      console.warn('[db] people: dropped columns on insert:', dropped.join(', '));
    }
  } catch (err) {
    // This used to be logged and ignored, so an import reported people as
    // added who were never saved — they vanished on the next page load, and
    // their invites failed for want of a person to point at. Now it fails.
    store.people.splice(store.people.indexOf(person), 1);
    console.error('[db] failed to save person:', err);
    throw new PersonNotSavedError(err);
  }
  return person;
}

/** A person the database refused to store; the message says what to do. */
export class PersonNotSavedError extends Error {
  constructor(cause: unknown) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    super(
      /institutionId|null value/i.test(detail)
        ? 'The database still requires an institution for every person. Run supabase/migrations/20261219170000_people_institution_optional.sql in the Supabase SQL editor, then try again.'
        : `The database refused this person: ${detail}`,
    );
    this.name = 'PersonNotSavedError';
  }
}

/** The id of an institution on the platform matching an id or name, or '' for none. */
function resolveInstitutionId(value: string | undefined): string {
  const wanted = value?.trim().toLowerCase();
  if (!wanted) return '';
  const match = store.institutions.find(
    (i) => i.id.toLowerCase() === wanted || i.name.toLowerCase() === wanted || i.shortName.toLowerCase() === wanted,
  );
  return match?.id ?? '';
}

/**
 * The profile an admin sees when previewing another console.
 *
 * Prefers the well-known demo profile for the role, but falls back to any
 * person holding it: the preferred row is a seeded id, and once a deployment is
 * running on real data there is no guarantee it still exists. Throwing here
 * would take down every page for the impersonating admin.
 */
export function getIdentityFor(role: Role): Person {
  return (
    getPerson(seed.roleIdentity[role]) ??
    // Any cohort: previewing a role must not depend on which year is shown.
    store.people.find((p) => p.role === role) ??
    requirePerson(seed.roleIdentity[role])
  );
}

/**
 * A person editing their own profile, already validated by
 * `parseProfilePatch` (lib/profile.ts). Written to the store and to Postgres
 * together, so the change survives the request and the next one reads it.
 */
export async function updateProfile(id: string, patch: ProfilePatch): Promise<Person | null> {
  const person = store.people.find((p) => p.id === id);
  if (!person) return null;
  await persistUpdate(TABLES.people, { id }, patch);
  Object.assign(person, patch);
  return person;
}

/**
 * Self-service account deletion's other half — see `deleteUser` in
 * `auth/store.ts` for the login side.
 *
 * Anonymizes rather than deletes the `Person` row: mentorships, workspaces
 * and messages all reference it, and the other half of a real pairing has a
 * legitimate reason to still see *that they had a mentor/mentee*, just not
 * who. A hard delete would either cascade into destroying the other party's
 * own history or leave dangling references, neither of which "the user
 * asked to be forgotten" requires.
 */
export async function anonymizePerson(id: string): Promise<void> {
  const patch = { name: 'Deleted user', email: `deleted-${id}@ghmp.invalid`, location: 'Unknown' };
  const person = store.people.find((p) => p.id === id);
  if (person) Object.assign(person, patch);
  await persistUpdate(TABLES.people, { id }, patch);
}

/* -------------------------------------------------------------------------- */
/* Mentorships                                                                 */
/* -------------------------------------------------------------------------- */

export const getMentorships = (scope: ProgrammeScope) =>
  store.mentorships.filter((m) => inScope(scope, m.programmeId) && mentorshipInCohort(m));
export const getMentorship = (id: string) => store.mentorships.find((m) => m.id === id);
export const getMentorshipsForMentor = (mentorId: string) =>
  store.mentorships.filter((m) => m.mentorId === mentorId && m.status === 'active');
export const getMentorshipsForMentee = (menteeId: string) =>
  store.mentorships.filter((m) => m.menteeId === menteeId && m.status === 'active');

/**
 * The SYP's active pairing in the cohort being shown — what matching asks.
 * Unlike `getPrimaryMentorship`, a pairing from an earlier year doesn't count,
 * so a returning SYP is matched again in their new year.
 */
export function getCurrentMentorshipForMentee(menteeId: string): Mentorship | undefined {
  return getMentorshipsForMentee(menteeId)
    .filter((m) => mentorshipInCohort(m))
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())[0];
}

/**
 * Active pairings in the year being shown (the current one, unless staff
 * picked another). Last year's pairings stay active in the records but are
 * not what a mentor's dashboard or the meeting space should list.
 */
export const getCurrentMentorshipsForMentor = (mentorId: string) =>
  getMentorshipsForMentor(mentorId).filter((m) => mentorshipInCohort(m));
export const getCurrentMentorshipsForMentee = (menteeId: string) =>
  getMentorshipsForMentee(menteeId).filter((m) => mentorshipInCohort(m));

/** The mentee's primary (most recently started) active mentorship in the year being shown. */
export function getPrimaryMentorship(menteeId: string): Mentorship | undefined {
  return getCurrentMentorshipsForMentee(menteeId).sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
  )[0];
}

/** Every active pair below the risk threshold, worst first. */
export function getAtRiskMentorships(scope: ProgrammeScope) {
  return store.mentorships
    .filter((m) => m.status === 'active' && inScope(scope, m.programmeId) && mentorshipInCohort(m))
    .map((m) => ({ mentorship: m, health: computeHealth(m) }))
    .filter((row) => row.health.band === 'at-risk')
    .sort((a, b) => a.health.score - b.health.score);
}

export async function recordIntervention(mentorshipId: string, note: string) {
  const mentorship = getMentorship(mentorshipId);
  if (!mentorship) return null;

  // An intervention is a real contact event: it resets the inactivity clock and
  // schedules a re-engagement session, which lifts the pair's health score.
  mentorship.lastActivityAt = new Date().toISOString();
  mentorship.sessionsPlanned += 1;
  mentorship.flags = mentorship.flags.filter((f) => f !== 'flagged-communication');

  const entry = {
    id: nextId('iv'),
    mentorshipId,
    note,
    createdAt: new Date().toISOString(),
  };
  store.interventions.push(entry);

  await persistUpdate(
    TABLES.mentorships,
    { id: mentorshipId },
    {
      lastActivityAt: mentorship.lastActivityAt,
      sessionsPlanned: mentorship.sessionsPlanned,
      flags: mentorship.flags,
    },
  );
  await persistInsert(TABLES.interventions, entry);

  return { intervention: entry, health: computeHealth(mentorship) };
}

export const getInterventions = () => store.interventions;

/* -------------------------------------------------------------------------- */
/* Meetings                                                                    */
/* -------------------------------------------------------------------------- */

export const getMeetings = () => store.meetings;
export const getMeeting = (id: string) => store.meetings.find((m) => m.id === id);

export function getUpcomingMeetings(mentorshipIds: string[], limit = 5): Meeting[] {
  const now = Date.now();
  return store.meetings
    .filter(
      (m) =>
        m.status === 'scheduled' &&
        mentorshipIds.includes(m.mentorshipId) &&
        new Date(m.startsAt).getTime() > now,
    )
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
    .slice(0, limit);
}

export type ScheduleMeetingResult =
  | { ok: true; meeting: Meeting }
  | { ok: false; reason: 'not-found' }
  | { ok: false; reason: 'conflict'; role: 'mentor' | 'mentee'; personId: string; conflictsWith: Meeting };

const meetingWindow = (m: { startsAt: string; durationMin: number }) => {
  const start = new Date(m.startsAt).getTime();
  return { start, end: start + m.durationMin * 60_000 };
};

const windowsOverlap = (
  a: { start: number; end: number },
  b: { start: number; end: number },
) => a.start < b.end && b.start < a.end;

/**
 * The scheduled meeting (if any) for `personId` that overlaps `window`.
 *
 * Checked across every mentorship the person is part of, not just the one
 * being booked — a mentor with several mentees must not get double-booked
 * across pairings.
 */
function conflictingMeeting(
  personId: string,
  window: { start: number; end: number },
): Meeting | null {
  const mentorshipIds = new Set(
    store.mentorships
      .filter((m) => m.mentorId === personId || m.menteeId === personId)
      .map((m) => m.id),
  );
  return (
    store.meetings.find(
      (m) =>
        m.status === 'scheduled' &&
        mentorshipIds.has(m.mentorshipId) &&
        windowsOverlap(window, meetingWindow(m)),
    ) ?? null
  );
}

export async function scheduleMeeting(input: {
  mentorshipId: string;
  title: string;
  startsAt: string;
  durationMin?: number;
  joinUrl?: string | null;
}): Promise<ScheduleMeetingResult> {
  const mentorship = getMentorship(input.mentorshipId);
  if (!mentorship) return { ok: false, reason: 'not-found' };

  const durationMin = input.durationMin ?? 30;
  const window = meetingWindow({ startsAt: input.startsAt, durationMin });

  const mentorConflict = conflictingMeeting(mentorship.mentorId, window);
  if (mentorConflict) {
    return {
      ok: false,
      reason: 'conflict',
      role: 'mentor',
      personId: mentorship.mentorId,
      conflictsWith: mentorConflict,
    };
  }
  const menteeConflict = conflictingMeeting(mentorship.menteeId, window);
  if (menteeConflict) {
    return {
      ok: false,
      reason: 'conflict',
      role: 'mentee',
      personId: mentorship.menteeId,
      conflictsWith: menteeConflict,
    };
  }

  const meeting: Meeting = {
    id: nextId('mt'),
    mentorshipId: input.mentorshipId,
    title: input.title,
    startsAt: input.startsAt,
    durationMin,
    status: 'scheduled',
    modality: 'video',
    // Never store an unvalidated link: it is rendered as an href, so a
    // `javascript:` value would be stored XSS.
    joinUrl: safeJoinUrl(input.joinUrl),
  };
  store.meetings.push(meeting);

  // `joinUrl` arrived with a migration, so tolerate a database that has not had
  // it applied yet: the session is still scheduled, just without the link.
  const { dropped } = await persistInsertTolerant(TABLES.meetings, meeting, ['joinUrl']);
  if (dropped.length) meeting.joinUrl = null;

  return { ok: true, meeting };
}

/* -------------------------------------------------------------------------- */
/* Workspaces                                                                  */
/* -------------------------------------------------------------------------- */

export const getWorkspaces = () => store.workspaces;
export const getWorkspace = (mentorshipId: string) =>
  store.workspaces.find((w) => w.mentorshipId === mentorshipId);

/**
 * The pairing's workspace, opened on first use.
 *
 * Matching creates a mentorship but used to create no workspace, so every
 * pairing made by the matching engine had nowhere to schedule a session, keep
 * notes or open the session room — the workspace page answered 404. This opens
 * an empty one for any active pairing that lacks it, and is safe to call from
 * concurrent requests: the insert leaves an existing row alone.
 */
export async function ensureWorkspace(mentorshipId: string): Promise<Workspace | undefined> {
  const existing = getWorkspace(mentorshipId);
  if (existing) return existing;
  const mentorship = getMentorship(mentorshipId);
  if (!mentorship || mentorship.status !== 'active') return undefined;
  const now = new Date().toISOString();
  const ws: Workspace = {
    mentorshipId,
    synthesis: { sessionDate: '', paragraphs: [], keyTakeaway: '', tags: [] },
    notes: '',
    notesUpdatedAt: now,
    agenda: [],
    actionItems: [],
    files: [],
  };
  store.workspaces.push(ws);
  await persistInsertIfAbsent(TABLES.workspaces, ws, 'mentorshipId');
  return ws;
}

/** True when the workspace has a real session summary to show. */
export const hasSynthesis = (ws: Workspace) => ws.synthesis.paragraphs.length > 0;

export async function updateNotes(mentorshipId: string, notes: string): Promise<Workspace | null> {
  const ws = await ensureWorkspace(mentorshipId);
  if (!ws) return null;
  ws.notes = notes;
  ws.notesUpdatedAt = new Date().toISOString();
  await persistUpdate(
    TABLES.workspaces,
    { mentorshipId },
    { notes: ws.notes, notesUpdatedAt: ws.notesUpdatedAt },
  );
  return ws;
}

export async function toggleAgendaItem(mentorshipId: string, itemId: string, done?: boolean) {
  const ws = getWorkspace(mentorshipId);
  const item = ws?.agenda.find((a) => a.id === itemId);
  if (!ws || !item) return null;
  item.done = done ?? !item.done;
  await persistUpdate(TABLES.workspaces, { mentorshipId }, { agenda: ws.agenda });
  return item;
}

export async function addAgendaItem(
  mentorshipId: string,
  text: string,
): Promise<AgendaItem | null> {
  const ws = await ensureWorkspace(mentorshipId);
  if (!ws) return null;
  const item: AgendaItem = { id: nextId('ag'), text, done: false };
  ws.agenda.push(item);
  await persistUpdate(TABLES.workspaces, { mentorshipId }, { agenda: ws.agenda });
  return item;
}

export async function toggleActionItem(mentorshipId: string, itemId: string, done?: boolean) {
  const ws = getWorkspace(mentorshipId);
  const item = ws?.actionItems.find((a) => a.id === itemId);
  if (!ws || !item) return null;
  item.done = done ?? !item.done;

  // Completing an action item is genuine forward progress on the pairing.
  const mentorship = getMentorship(mentorshipId);
  if (mentorship) mentorship.lastActivityAt = new Date().toISOString();

  await persistUpdate(TABLES.workspaces, { mentorshipId }, { actionItems: ws.actionItems });
  if (mentorship) {
    await persistUpdate(
      TABLES.mentorships,
      { id: mentorshipId },
      { lastActivityAt: mentorship.lastActivityAt },
    );
  }
  return item;
}

export async function addActionItem(
  mentorshipId: string,
  input: { text: string; assigneeId: string; dueAt?: string | null },
): Promise<ActionItem | null> {
  const ws = await ensureWorkspace(mentorshipId);
  if (!ws) return null;
  const item: ActionItem = {
    id: nextId('ai'),
    text: input.text,
    assigneeId: input.assigneeId,
    dueAt: input.dueAt ?? null,
    done: false,
  };
  ws.actionItems.push(item);
  await persistUpdate(TABLES.workspaces, { mentorshipId }, { actionItems: ws.actionItems });
  return item;
}

/* -------------------------------------------------------------------------- */
/* Goals                                                                       */
/* -------------------------------------------------------------------------- */

export const getGoals = () => store.goals;
export const getGoal = (id: string) => store.goals.find((g) => g.id === id);
export const getPendingGoalsForMentor = (mentorId: string) => {
  const ids = getMentorshipsForMentor(mentorId).map((m) => m.id);
  return store.goals.filter((g) => g.status === 'pending' && ids.includes(g.mentorshipId));
};
export const getGoalsForMentee = (menteeId: string) =>
  store.goals.filter((g) => g.menteeId === menteeId);

export async function decideGoal(goalId: string, status: GoalStatus): Promise<Goal | null> {
  const goal = store.goals.find((g) => g.id === goalId);
  if (!goal) return null;
  goal.status = status;

  const mentorship = getMentorship(goal.mentorshipId);
  if (mentorship) {
    mentorship.lastActivityAt = new Date().toISOString();
    if (status === 'approved') {
      mentorship.goalsCompleted = Math.min(mentorship.goalsCompleted + 1, mentorship.goalsTotal);
    }
    await persistUpdate(
      TABLES.mentorships,
      { id: mentorship.id },
      { lastActivityAt: mentorship.lastActivityAt, goalsCompleted: mentorship.goalsCompleted },
    );
  }

  await persistUpdate(TABLES.goals, { id: goalId }, { status });
  return goal;
}

/* -------------------------------------------------------------------------- */
/* Roadmap & competencies                                                      */
/* -------------------------------------------------------------------------- */

export const getMilestones = (userId: string) =>
  store.milestones.filter((m) => m.userId === userId);
export const getMilestone = (id: string) => store.milestones.find((m) => m.id === id);
export const getCompetencies = (userId: string) =>
  store.competencies.filter((c) => c.userId === userId);

export async function advanceMilestone(
  milestoneId: string,
  progress: number,
): Promise<Milestone | null> {
  const milestone = store.milestones.find((m) => m.id === milestoneId);
  if (!milestone) return null;
  milestone.progress = Math.max(0, Math.min(100, Math.round(progress)));
  if (milestone.progress >= 100) {
    milestone.status = 'completed';
    milestone.dueLabel = 'Completed';
    const next = store.milestones.find(
      (m) => m.userId === milestone.userId && m.status === 'upcoming',
    );
    if (next) {
      next.status = 'current';
      await persistUpdate(TABLES.milestones, { id: next.id }, { status: next.status });
    }
  }

  await persistUpdate(
    TABLES.milestones,
    { id: milestoneId },
    { progress: milestone.progress, status: milestone.status, dueLabel: milestone.dueLabel },
  );
  return milestone;
}

/* -------------------------------------------------------------------------- */
/* Research                                                                    */
/* -------------------------------------------------------------------------- */

export const getResearchProjects = (ownerId?: string) =>
  ownerId ? store.researchProjects.filter((p) => p.ownerId === ownerId) : store.researchProjects;
export const getPublications = (ownerId?: string) =>
  ownerId ? store.publications.filter((p) => p.ownerId === ownerId) : store.publications;
export const getGrants = () => store.grants;
export const getConferences = () => store.conferences;

export async function createResearchProject(input: {
  ownerId: string;
  title: string;
  stage?: ResearchProject['stage'];
}): Promise<ResearchProject> {
  const project: ResearchProject = {
    id: nextId('rp'),
    ownerId: input.ownerId,
    title: input.title,
    stage: input.stage ?? 'IRB Pending',
    coAuthorIds: [],
    extraAuthors: 0,
    deadlineLabel: 'No deadline set',
    urgent: false,
  };
  store.researchProjects.unshift(project);
  await persistInsert(TABLES.researchProjects, project);
  return project;
}

/** Citations across a person's publications, used for the impact tile. */
export const getCitationCount = (ownerId: string) =>
  getPublications(ownerId).reduce((sum, p) => sum + p.citations, 0);

/* -------------------------------------------------------------------------- */
/* Institutions                                                                */
/* -------------------------------------------------------------------------- */

export const getInstitutions = () => store.institutions;
export const getInstitution = (id: string) => store.institutions.find((i) => i.id === id);

/* -------------------------------------------------------------------------- */
/* Notifications & insights                                                    */
/* -------------------------------------------------------------------------- */

export const getNotifications = (role: Role) =>
  store.notifications
    .filter((n) => n.audience.includes(role))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
export const getNotification = (id: string) => store.notifications.find((n) => n.id === id);

export const getUnreadCount = (role: Role) =>
  getNotifications(role).filter((n) => !n.read).length;

export async function markNotificationRead(id: string, read = true) {
  const n = store.notifications.find((x) => x.id === id);
  if (!n) return null;
  n.read = read;
  await persistUpdate(TABLES.notifications, { id }, { read });
  return n;
}

export async function markAllNotificationsRead(role: Role) {
  const list = getNotifications(role);
  list.forEach((n) => {
    n.read = true;
  });
  await persistUpdateMany(TABLES.notifications, list.map((n) => n.id), { read: true });
  return list;
}

export const getInsights = (role: Role) =>
  store.insights.filter((i) => i.audience.includes(role) && !i.dismissed);
export const getInsight = (id: string) => store.insights.find((i) => i.id === id);

export async function dismissInsight(id: string) {
  const insight = store.insights.find((i) => i.id === id);
  if (!insight) return null;
  insight.dismissed = true;
  await persistUpdate(TABLES.insights, { id }, { dismissed: true });
  return insight;
}

/* -------------------------------------------------------------------------- */
/* Network, archive, support                                                   */
/* -------------------------------------------------------------------------- */

export const getNetworkConnections = () => store.networkConnections;
export const getNetworkConnection = (id: string) =>
  store.networkConnections.find((c) => c.id === id);
export const getNetworkEvents = () => store.networkEvents;
export const getArchiveEntries = () => store.archiveEntries;
export const getSupportArticles = () => store.supportArticles;

export async function updateConnection(id: string, status: NetworkConnection['status']) {
  const conn = store.networkConnections.find((c) => c.id === id);
  if (!conn) return null;
  conn.status = status;
  await persistUpdate(TABLES.networkConnections, { id }, { status });
  return conn;
}

/* -------------------------------------------------------------------------- */
/* Matching                                                                    */
/* -------------------------------------------------------------------------- */

export const getApprovedMatches = () => store.approvedMatches;

export type ApproveMatchResult =
  | { ok: true; record: MatchDecision; mentorship: Mentorship }
  | { ok: false; reason: 'not-found' }
  | { ok: false; reason: 'cross-programme' }
  | { ok: false; reason: 'cross-category' }
  | { ok: false; reason: 'mentor-at-capacity'; capacityUsed: number; capacityTotal: number }
  | { ok: false; reason: 'mentee-already-paired'; existingMentorshipId: string };

/**
 * Approves a pairing and opens the mentorship.
 *
 * The decision is recorded with full provenance rather than as a bare score:
 * which policy produced it, what each feature contributed, where the chosen
 * mentor placed in the ranking, who signed it off, and — when a coordinator
 * goes against the engine — why. That record is what makes a pairing made
 * today still explainable after the weights change, and what lets the
 * programme measure how often the engine agrees with the human judgement it
 * is replacing.
 *
 * Two things are enforced here, not just in the ranking a coordinator sees
 * beforehand — capacity can change between when a shortlist was rendered and
 * when it is acted on, and this is the one place every approval, from the
 * console or a direct API call, actually goes through:
 *
 *   - A mentor already at capacity is refused outright. `rankMentors` already
 *     excludes them from the shortlist; this closes the gap where the
 *     shortlist was rendered before someone else's approval filled the slot.
 *   - A mentee who already has an active mentorship is refused, unless
 *     `reassignFromMentorshipId` names that exact mentorship — an explicit
 *     reassignment, which closes the old pairing as part of the same
 *     operation, rather than a silent double-pairing. Your WMW data has real
 *     cases of exactly this ("Reassigned to Otridah"); before this there was
 *     no way to record one without leaving both mentorships active.
 */
export async function approveMatch(
  menteeId: string,
  mentorId: string,
  score: number,
  provenance: {
    decidedBy: string;
    overrideReason?: string | null;
    policy?: MatchingPolicy;
    reassignFromMentorshipId?: string;
  },
): Promise<ApproveMatchResult> {
  const mentee = getPerson(menteeId);
  const mentor = getPerson(mentorId);
  if (!mentee || !mentor) return { ok: false, reason: 'not-found' };

  // Pairing across programmes would join two tenants' data through the
  // mentorship, and every downstream read (sessions, notes, messages) would
  // follow it. Refuse rather than repair after the fact.
  if (mentee.programmeId !== mentor.programmeId) return { ok: false, reason: 'cross-programme' };
  // A WMW SYP only with a WMW mentor, a General SYP only with a General one.
  if (categoryOf(mentee) !== categoryOf(mentor)) return { ok: false, reason: 'cross-category' };

  // The year this pairing belongs to: the one being viewed if the SYP is in
  // it, otherwise the SYP's latest. A returning mentor's load and an SYP's
  // existing pairing are counted within that year only, so last year's
  // pairings neither fill this year's capacity nor block a new match.
  const view = cohortView();
  const cohort =
    view && view !== UNTAGGED && mentee.cohorts?.includes(view) ? view : (mentee.cohorts?.at(-1) ?? null);
  const sameYear = (m: Mentorship) => !cohort || mentorshipCohort(m) === cohort;
  const yearMentorships = store.mentorships.filter(sameYear);

  const capacityTotal = mentor.capacity ?? 4;
  const capacityUsed = activeLoad(mentorId, yearMentorships);
  if (capacityUsed >= capacityTotal) {
    return { ok: false, reason: 'mentor-at-capacity', capacityUsed, capacityTotal };
  }

  const existing = getMentorshipsForMentee(menteeId)
    .filter(sameYear)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())[0];
  if (existing && existing.id !== provenance.reassignFromMentorshipId) {
    return { ok: false, reason: 'mentee-already-paired', existingMentorshipId: existing.id };
  }

  const policy = provenance.policy ?? DEFAULT_POLICY;
  const scored = scoreMatch(mentee, mentor, yearMentorships, policy);
  const rank = recommendationRank(
    mentee,
    mentorId,
    getPeopleByRole(mentee.programmeId, 'mentor'),
    yearMentorships,
    policy,
  );

  // "Accepted the recommendation" means the engine's own top pick. Anything
  // else is an override, including picking the number two — the distinction is
  // what makes the agreement rate meaningful.
  const decisionType: MatchDecisionType = rank === 1 ? 'accepted-recommendation' : 'manual-override';

  const record: MatchDecision = {
    id: nextId('am'),
    menteeId,
    mentorId,
    score,
    policyId: policy.id,
    policyVersion: policy.version,
    contributions: scored.contributions,
    recommendationRank: rank,
    decisionType,
    decidedBy: provenance.decidedBy,
    overrideReason: provenance.overrideReason ?? null,
    createdAt: new Date().toISOString(),
  };
  store.approvedMatches.push(record);

  const mentorship: Mentorship = {
    id: nextId('ms'),
    programmeId: mentee.programmeId,
    mentorId,
    menteeId,
    track: `${mentor.specialty} Mentorship Track`,
    startedAt: new Date().toISOString(),
    status: 'active',
    sessionsCompleted: 0,
    sessionsPlanned: 8,
    messagesLast30d: 0,
    lastActivityAt: new Date().toISOString(),
    goalsCompleted: 0,
    goalsTotal: 6,
    missedMeetings: 0,
    flags: [],
    clinicalHealth: 70,
    researchProgress: 50,
    cohort,
  };
  store.mentorships.push(mentorship);

  // Provenance arrived with a migration. Until it is applied the pairing is
  // still recorded — losing the match itself because the audit columns do not
  // exist yet would be the worse failure — and the dropped fields are logged.
  await persistInsertTolerant(TABLES.approvedMatches, record, [
    'policyId',
    'policyVersion',
    'contributions',
    'recommendationRank',
    'decisionType',
    'decidedBy',
    'overrideReason',
  ]);
  // `programmeId` arrived on `mentorships` with a migration
  // (20260820120000_add_programmeid_to_mentorships.sql). Until that migration
  // is applied, insert it tolerantly rather than failing the whole approval —
  // confirmed necessary directly: without this, every approval 500'd against
  // the live database, because the column genuinely did not exist yet.
  await persistInsertTolerant(TABLES.mentorships, mentorship, ['programmeId', 'cohort']);
  await ensureWorkspace(mentorship.id);

  if (existing) {
    existing.status = 'completed';
    await persistUpdate(TABLES.mentorships, { id: existing.id }, { status: 'completed' });
  }

  return { ok: true, record, mentorship };
}

/* -------------------------------------------------------------------------- */
/* Messages                                                                    */
/* -------------------------------------------------------------------------- */

export const getMessages = (mentorshipId: string) =>
  store.messages
    .filter((m) => m.mentorshipId === mentorshipId)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

/** Every thread a person takes part in, most recent first. */
export function getThreadsFor(personId: string) {
  return store.mentorships
    .filter((m) => m.mentorId === personId || m.menteeId === personId)
    .map((mentorship) => {
      const thread = getMessages(mentorship.id);
      const last = thread[thread.length - 1];
      return {
        mentorship,
        counterpart: getPerson(
          mentorship.mentorId === personId ? mentorship.menteeId : mentorship.mentorId,
        ),
        lastMessage: last ?? null,
        unread: thread.filter((m) => m.authorId !== personId && !m.readBy.includes(personId)).length,
      };
    })
    .sort((a, b) => {
      const at = a.lastMessage ? new Date(a.lastMessage.createdAt).getTime() : 0;
      const bt = b.lastMessage ? new Date(b.lastMessage.createdAt).getTime() : 0;
      return bt - at;
    });
}

/**
 * Sending a message is real engagement: it feeds the message count and the
 * recency factor that mentorship health is derived from.
 */
export async function sendMessage(input: {
  mentorshipId: string;
  authorId: string;
  body: string;
}): Promise<Message | null> {
  const mentorship = getMentorship(input.mentorshipId);
  if (!mentorship) return null;

  const message: Message = {
    id: nextId('msg'),
    mentorshipId: input.mentorshipId,
    authorId: input.authorId,
    body: input.body,
    createdAt: new Date().toISOString(),
    readBy: [input.authorId],
  };
  store.messages.push(message);

  mentorship.messagesLast30d += 1;
  mentorship.lastActivityAt = message.createdAt;

  await persistInsert(TABLES.messages, message);
  await persistUpdate(
    TABLES.mentorships,
    { id: mentorship.id },
    { messagesLast30d: mentorship.messagesLast30d, lastActivityAt: mentorship.lastActivityAt },
  );

  return message;
}

export async function markThreadRead(mentorshipId: string, personId: string) {
  const changed = getMessages(mentorshipId).filter((m) => !m.readBy.includes(personId));
  changed.forEach((m) => m.readBy.push(personId));

  // `readBy` differs per row, so these cannot be one bulk update.
  await Promise.all(
    changed.map((m) => persistUpdate(TABLES.messages, { id: m.id }, { readBy: m.readBy })),
  );

  return getMessages(mentorshipId);
}

/* -------------------------------------------------------------------------- */
/* Video sessions                                                              */
/* -------------------------------------------------------------------------- */

export const getCalls = (mentorshipId?: string) =>
  mentorshipId ? store.calls.filter((c) => c.mentorshipId === mentorshipId) : store.calls;

export const getCall = (callId: string) => store.calls.find((c) => c.id === callId);

export async function startCall(
  mentorshipId: string,
  startedBy: string,
): Promise<CallSession | null> {
  const mentorship = getMentorship(mentorshipId);
  if (!mentorship) return null;

  const next = getUpcomingMeetings([mentorshipId], 1)[0];
  const call: CallSession = {
    id: nextId('call'),
    mentorshipId,
    startedBy,
    startedAt: new Date().toISOString(),
    endedAt: null,
    durationMin: null,
    meetingId: next?.id ?? null,
    attendance: [],
    held: null,
  };
  store.calls.push(call);

  mentorship.lastActivityAt = call.startedAt;

  await persistInsertTolerant(TABLES.calls, call, ['attendance', 'held']);
  await persistUpdate(
    TABLES.mentorships,
    { id: mentorshipId },
    { lastActivityAt: mentorship.lastActivityAt },
  );

  return call;
}

/**
 * Ending a call books the session against the plan and completes the scheduled
 * meeting it was opened from — the same signals a real session would produce.
 */
export async function endCall(
  callId: string,
  at: Date = new Date(),
): Promise<{ call: CallSession; mentorship: Mentorship } | null> {
  const call = store.calls.find((c) => c.id === callId);
  if (!call || call.endedAt) return null;

  const mentorship = getMentorship(call.mentorshipId);
  if (!mentorship) return null;

  const endedAt = at;
  call.endedAt = endedAt.toISOString();
  const attendance = call.attendance ?? [];
  for (const stay of attendance) stay.leftAt ??= call.endedAt;

  if (attendance.length > 0) {
    // A video call: it is a session only if the mentor and the SYP were in it
    // together, and the minutes booked are the minutes they overlapped.
    const together = minutesTogether(attendance, mentorship.mentorId, mentorship.menteeId);
    call.held = together >= MIN_SESSION_MINUTES;
    call.durationMin = together;
  } else {
    // Older path with no attendance (ended by hand): wall time, always booked.
    call.held = true;
    call.durationMin = Math.max(
      1,
      Math.round((endedAt.getTime() - new Date(call.startedAt).getTime()) / 60_000),
    );
  }

  if (!call.held) {
    await persistUpdateTolerant(
      TABLES.calls,
      { id: callId },
      { endedAt: call.endedAt, durationMin: call.durationMin, attendance, held: false },
      ['attendance', 'held'],
    );
    return { call, mentorship };
  }

  mentorship.sessionsCompleted = Math.min(
    mentorship.sessionsCompleted + 1,
    Math.max(mentorship.sessionsPlanned, mentorship.sessionsCompleted + 1),
  );
  mentorship.lastActivityAt = call.endedAt;

  const meeting = store.meetings.find((m) => m.id === call.meetingId);
  if (meeting) meeting.status = 'completed';

  const mentor = getPerson(mentorship.mentorId);
  if (mentor?.mentorshipHoursYtd !== undefined) {
    mentor.mentorshipHoursYtd += Math.max(1, Math.round(call.durationMin / 60));
  }

  await persistUpdateTolerant(
    TABLES.calls,
    { id: callId },
    { endedAt: call.endedAt, durationMin: call.durationMin, attendance, held: true },
    ['attendance', 'held'],
  );
  await persistUpdate(
    TABLES.mentorships,
    { id: mentorship.id },
    {
      sessionsCompleted: mentorship.sessionsCompleted,
      lastActivityAt: mentorship.lastActivityAt,
    },
  );
  if (meeting) {
    await persistUpdate(TABLES.meetings, { id: meeting.id }, { status: meeting.status });
  }
  if (mentor?.mentorshipHoursYtd !== undefined) {
    await persistUpdate(
      TABLES.people,
      { id: mentor.id },
      { mentorshipHoursYtd: mentor.mentorshipHoursYtd },
    );
  }

  return { call, mentorship };
}

/** Minutes the mentor and SYP must overlap in a video call for it to count. */
export const MIN_SESSION_MINUTES = 5;
/** A browser that has not checked in for this long has left the call. */
export const CALL_SILENCE_MS = 3 * 60_000;
/** An open call this old with nobody in it is closed rather than rejoined. */
const CALL_REUSE_MS = 4 * 60 * 60_000;

type Span = [number, number];

function spansOf(stays: CallAttendance[], personId: string, now: number): Span[] {
  const spans = stays
    .filter((s) => s.personId === personId)
    .map((s): Span => [Date.parse(s.joinedAt), s.leftAt ? Date.parse(s.leftAt) : now])
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  // Merge overlapping stays (two tabs, a quick rejoin).
  const merged: Span[] = [];
  for (const span of spans) {
    const last = merged[merged.length - 1];
    if (last && span[0] <= last[1]) last[1] = Math.max(last[1], span[1]);
    else merged.push([...span]);
  }
  return merged;
}

/** Whole minutes both people were in the call at the same time. */
export function minutesTogether(
  stays: CallAttendance[],
  a: string,
  b: string,
  now = Date.now(),
): number {
  const left = spansOf(stays, a, now);
  const right = spansOf(stays, b, now);
  let ms = 0;
  for (const [s1, e1] of left) {
    for (const [s2, e2] of right) ms += Math.max(0, Math.min(e1, e2) - Math.max(s1, s2));
  }
  return Math.floor(ms / 60_000);
}

const isOpen = (stay: CallAttendance) => stay.leftAt === null;

async function saveAttendance(call: CallSession) {
  await persistUpdateTolerant(
    TABLES.calls,
    { id: call.id },
    { attendance: call.attendance ?? [] },
    ['attendance'],
  );
}

/**
 * Closes stays whose browser went quiet (a closed laptop sends no "left"), and
 * ends calls that nobody is in any more. Run before reading or joining calls.
 */
export async function sweepCalls(mentorshipId?: string, now = Date.now()): Promise<void> {
  const open = store.calls.filter(
    (c) => !c.endedAt && (!mentorshipId || c.mentorshipId === mentorshipId),
  );
  for (const call of open) {
    const stays = call.attendance ?? [];
    let changed = false;
    for (const stay of stays.filter(isOpen)) {
      if (now - Date.parse(stay.lastSeenAt) > CALL_SILENCE_MS) {
        stay.leftAt = stay.lastSeenAt;
        changed = true;
      }
    }
    const empty = stays.length > 0 && !stays.some(isOpen);
    const abandoned = stays.length === 0 && now - Date.parse(call.startedAt) > CALL_REUSE_MS;
    if (abandoned) {
      // Opened and never entered: close it without booking anything.
      call.endedAt = new Date(now).toISOString();
      call.durationMin = 0;
      call.held = false;
      await persistUpdateTolerant(
        TABLES.calls,
        { id: call.id },
        { endedAt: call.endedAt, durationMin: 0, held: false },
        ['held'],
      );
    } else if (empty) {
      const last = stays.reduce((t, s) => Math.max(t, Date.parse(s.leftAt!)), Date.parse(call.startedAt));
      await endCall(call.id, new Date(Math.min(now, last)));
    } else if (changed) {
      await saveAttendance(call);
    }
  }
}

/** The call in progress on this pairing, if any. */
export function openCall(mentorshipId: string): CallSession | undefined {
  return store.calls.find((c) => c.mentorshipId === mentorshipId && !c.endedAt);
}

/**
 * Someone entered the video room. Both members of the pair share one call
 * record: the first to arrive opens it, the second joins it.
 */
export async function joinCall(
  mentorshipId: string,
  personId: string,
  now = Date.now(),
): Promise<CallSession | null> {
  await sweepCalls(mentorshipId, now);
  const call = openCall(mentorshipId) ?? (await startCall(mentorshipId, personId));
  if (!call) return null;
  call.attendance ??= [];
  const at = new Date(now).toISOString();
  const mine = call.attendance.find((s) => s.personId === personId && isOpen(s));
  if (mine) mine.lastSeenAt = at;
  else call.attendance.push({ personId, joinedAt: at, lastSeenAt: at, leftAt: null });
  await saveAttendance(call);
  return call;
}

/** A check-in from someone's browser while they are in the call. */
export async function pingCall(callId: string, personId: string, now = Date.now()) {
  const call = getCall(callId);
  const mine = call?.attendance?.find((s) => s.personId === personId && isOpen(s));
  if (!call || call.endedAt || !mine) return null;
  mine.lastSeenAt = new Date(now).toISOString();
  await saveAttendance(call);
  return call;
}

/**
 * Someone left the video room. When the last person leaves, the call ends and
 * — if the pair were in it together long enough — is booked as a session.
 */
export async function leaveCall(
  callId: string,
  personId: string,
  now = Date.now(),
): Promise<{ call: CallSession; mentorship: Mentorship | undefined } | null> {
  const call = getCall(callId);
  if (!call) return null;
  const at = new Date(now).toISOString();
  for (const stay of (call.attendance ?? []).filter((s) => s.personId === personId && isOpen(s))) {
    stay.leftAt = at;
    stay.lastSeenAt = at;
  }
  if (!call.endedAt && !(call.attendance ?? []).some(isOpen)) {
    const ended = await endCall(call.id, new Date(now));
    return ended ?? { call, mentorship: getMentorship(call.mentorshipId) };
  }
  if (!call.endedAt) await saveAttendance(call);
  return { call, mentorship: getMentorship(call.mentorshipId) };
}

/* -------------------------------------------------------------------------- */
/* Campaigns & support tickets                                                 */
/* -------------------------------------------------------------------------- */

export const getCampaigns = () => store.campaigns;

export async function createCampaign(input: {
  title: string;
  specialty: Specialty | 'All specialties';
  target: number;
  note: string;
  createdBy: string;
}): Promise<Campaign> {
  const campaign: Campaign = {
    id: nextId('cmp'),
    title: input.title,
    specialty: input.specialty,
    target: input.target,
    note: input.note,
    createdBy: input.createdBy,
    createdAt: new Date().toISOString(),
    status: 'running',
  };
  store.campaigns.unshift(campaign);
  await persistInsert(TABLES.campaigns, campaign);
  return campaign;
}

export async function closeCampaign(id: string) {
  const campaign = store.campaigns.find((c) => c.id === id);
  if (!campaign) return null;
  campaign.status = 'closed';
  await persistUpdate(TABLES.campaigns, { id }, { status: 'closed' });
  return campaign;
}

export const getTickets = (personId?: string) =>
  personId ? store.tickets.filter((t) => t.personId === personId) : store.tickets;

export async function createTicket(input: {
  personId: string;
  category: string;
  subject: string;
  body: string;
}): Promise<SupportTicket> {
  const ticket: SupportTicket = {
    id: nextId('tkt'),
    personId: input.personId,
    category: input.category,
    subject: input.subject,
    body: input.body,
    createdAt: new Date().toISOString(),
    status: 'open',
  };
  store.tickets.unshift(ticket);
  await persistInsert(TABLES.tickets, ticket);
  return ticket;
}

/* -------------------------------------------------------------------------- */
/* Search                                                                      */
/* -------------------------------------------------------------------------- */

export interface SearchHit {
  id: string;
  kind: 'person' | 'mentorship' | 'project' | 'publication' | 'archive' | 'grant';
  title: string;
  subtitle: string;
  href: string;
}

/**
 * One query across people, pairings, research and the archive.
 *
 * `scope` confines people, pairings and research to the searcher's own
 * programme — `ALL_PROGRAMMES` for admins, otherwise a real programme id (see
 * {@link scopeOf}). Without it a signed-in user in one programme could search
 * up another programme's roster and pairings by name, crossing the same
 * tenant boundary every list endpoint already enforces. The archive and
 * grants carry no programme (or owner) of their own — they are shared
 * platform-wide resources everywhere else in the app, so search leaves them
 * that way rather than inventing a boundary the data model doesn't have.
 */
export function search(query: string, scope: ProgrammeScope, limit = 24): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];

  const hit = (value: string | undefined) => Boolean(value && value.toLowerCase().includes(q));
  const hits: SearchHit[] = [];

  store.people.filter((p) => inScope(scope, p.programmeId) && personInCohort(p)).forEach((person) => {
    if (
      hit(person.name) ||
      hit(person.specialty) ||
      hit(person.title) ||
      hit(person.location) ||
      person.interests.some(hit)
    ) {
      hits.push({
        id: person.id,
        kind: 'person',
        title: person.name,
        subtitle: `${person.title} · ${person.specialty}`,
        href: `/people/${person.id}`,
      });
    }
  });

  store.mentorships.filter((m) => inScope(scope, m.programmeId) && mentorshipInCohort(m)).forEach((m) => {
    const mentor = getPerson(m.mentorId);
    const mentee = getPerson(m.menteeId);
    if (hit(m.track) || hit(mentor?.name) || hit(mentee?.name)) {
      hits.push({
        id: m.id,
        kind: 'mentorship',
        title: `${mentee?.name ?? 'Mentee'} & ${mentor?.name ?? 'Mentor'}`,
        subtitle: m.track,
        href: `/workspace/${m.id}`,
      });
    }
  });

  const ownedInScope = (ownerId: string) => {
    const owner = getPerson(ownerId);
    return owner !== undefined && inScope(scope, owner.programmeId);
  };

  store.researchProjects.filter((p) => ownedInScope(p.ownerId)).forEach((project) => {
    if (hit(project.title) || hit(project.stage)) {
      hits.push({
        id: project.id,
        kind: 'project',
        title: project.title,
        subtitle: `${project.stage} · ${project.deadlineLabel}`,
        href: '/intelligence',
      });
    }
  });

  store.publications.filter((p) => ownedInScope(p.ownerId)).forEach((pub) => {
    if (hit(pub.title) || hit(pub.journal)) {
      hits.push({
        id: pub.id,
        kind: 'publication',
        title: pub.title,
        subtitle: `${pub.journal} · ${pub.date}`,
        href: '/intelligence',
      });
    }
  });

  store.grants.forEach((grant) => {
    if (hit(grant.title) || hit(grant.funder)) {
      hits.push({
        id: grant.id,
        kind: 'grant',
        title: grant.title,
        subtitle: `${grant.funder} · ${grant.amountLabel}`,
        href: '/intelligence',
      });
    }
  });

  store.archiveEntries.forEach((entry) => {
    if (hit(entry.title) || hit(entry.summary)) {
      hits.push({
        id: entry.id,
        kind: 'archive',
        title: entry.title,
        subtitle: entry.summary,
        href: '/archive',
      });
    }
  });

  return hits.slice(0, limit);
}

/* -------------------------------------------------------------------------- */
/* Analytics                                                                   */
/* -------------------------------------------------------------------------- */

export {
  cohortOutcomeSeries,
  engagementSeries,
  mauSeries,
  mentorHoursSeries,
  platformStats,
  specialtyDistribution,
} from './analytics';

/**
 * Every series and aggregate the consoles render, computed on access from the
 * rows `hydrate()` loaded out of Postgres.
 *
 * These are getters rather than plain values because the module is evaluated
 * once per worker while the store is refilled on every request — a snapshot
 * taken at import time would freeze the first request's numbers for the life of
 * the instance. `mentorHoursSeries` is not here: it is per-mentor, so callers
 * import it directly and pass an id.
 */
export const analytics = {
  get engagementSeries() {
    return analyticsSource.engagementSeries();
  },
  get mauSeries() {
    return analyticsSource.mauSeries();
  },
  get cohortOutcomeSeries() {
    return analyticsSource.cohortOutcomeSeries();
  },
  get specialtyDistribution() {
    return analyticsSource.specialtyDistribution();
  },
  get platformStats() {
    return analyticsSource.platformStats();
  },
  /**
   * Unlike the getters above, this one takes the caller's scope explicitly —
   * `programme.view` is held by `coordinator` and `institution`, not only
   * `admin`, so there is no single "the" answer the way there is for
   * platform-wide figures. Pass `scopeOf(viewer)`.
   */
  programmeStats(scope: ProgrammeScope = ALL_PROGRAMMES) {
    return analyticsSource.programmeStats(scope === ALL_PROGRAMMES ? undefined : scope);
  },
};

/** Live counts derived from the store rather than hard-coded. */
export function programmeSnapshot(scope: ProgrammeScope) {
  const active = store.mentorships.filter(
    (m) => m.status === 'active' && inScope(scope, m.programmeId) && mentorshipInCohort(m),
  );
  const scored = active.map((m) => computeHealth(m).score);
  const atRisk = scored.filter((s) => s < 43).length;
  const healthy = scored.filter((s) => s >= 80).length;
  const people = store.people.filter((p) => inScope(scope, p.programmeId) && personInCohort(p));
  return {
    activePairs: active.length,
    atRisk,
    healthy,
    averageHealth: scored.length
      ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length)
      : 0,
    mentors: people.filter((p) => p.role === 'mentor').length,
    mentees: people.filter((p) => p.role === 'mentee').length,
  };
}

/** Test-only: restores the store to its seeded state. */
export const __resetStore = resetStore;
