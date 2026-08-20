import peopleRaw from '../../../data/wmw-people.json';
import mentorshipsRaw from '../../../data/wmw-mentorships.json';
import { daysAgo } from '../seed';
import type { Institution, Mentorship, Person, Programme, Workspace } from '../types';

/**
 * Real cohort data imported from the Women Mentoring Women programme
 * spreadsheets (see `scripts/import-wmw.ts`). Layered in alongside the
 * fictional demo programme so the platform has one real tenant with real
 * people, not only illustrative data.
 */
export const WMW_PROGRAMME_ID = 'prog-wmw';

/**
 * WMW is a virtual, cross-institution programme, not one physical teaching
 * hospital — but `Person.institutionId` is a required foreign key, so it
 * still needs a real row to point at. This one stands in for "no single
 * institution" rather than misattributing mentees to whichever seeded
 * institution happened to be first.
 */
export const WMW_INSTITUTION_ID = 'inst-wmw';

interface WmwPersonRow {
  id: string;
  name: string;
  email: string;
  role: 'mentor' | 'mentee';
  pf?: string;
  certificateSent?: boolean;
}

interface WmwMentorshipRow {
  id: string;
  mentorId: string;
  menteeId: string;
  matchScore: number | null;
  matchingCriterion: string;
  pf: string;
  group: string;
  status: string;
}

const peopleRows = peopleRaw as WmwPersonRow[];
const mentorshipRows = mentorshipsRaw as WmwMentorshipRow[];

const menteeHasCertificate = new Set(
  peopleRows.filter((p) => p.certificateSent).map((p) => p.id),
);

export const wmwPeople: Person[] = peopleRows.map((p) => ({
  id: p.id,
  name: p.name,
  role: p.role,
  title: p.role === 'mentor' ? 'Volunteer Mentor' : 'Mentee',
  specialty: 'Global Health',
  stage: '—',
  programmeId: WMW_PROGRAMME_ID,
  institutionId: WMW_INSTITUTION_ID,
  location: 'Remote',
  languages: [],
  interests: [],
  email: p.email,
}));

const wmwPersonIds = new Set(wmwPeople.map((p) => p.id));

export const wmwMentorships: Mentorship[] = mentorshipRows
  .filter((m) => wmwPersonIds.has(m.mentorId) && wmwPersonIds.has(m.menteeId))
  .map((m) => {
    const completed = menteeHasCertificate.has(m.menteeId);
    return {
      id: m.id,
      programmeId: WMW_PROGRAMME_ID,
      mentorId: m.mentorId,
      menteeId: m.menteeId,
      track: m.matchingCriterion || 'Women Mentoring Women',
      startedAt: daysAgo(200),
      status: completed ? 'completed' : 'active',
      sessionsCompleted: completed ? 5 : 0,
      sessionsPlanned: 5,
      messagesLast30d: 0,
      lastActivityAt: daysAgo(200),
      goalsCompleted: 0,
      goalsTotal: 0,
      missedMeetings: 0,
      flags: [],
      clinicalHealth: 50,
      researchProgress: 0,
    };
  });

/**
 * Every pairing needs a workspace row to be reachable at all — the workspace
 * page 404s without one (`getWorkspace` returning undefined is treated the
 * same as an unknown mentorship). Starts empty/neutral: no session has been
 * synthesised yet, so nothing here is invented.
 */
export const wmwWorkspaces: Workspace[] = wmwMentorships.map((m) => ({
  mentorshipId: m.id,
  synthesis: {
    sessionDate: m.startedAt,
    paragraphs: [],
    keyTakeaway: 'No sessions recorded yet.',
    tags: [],
  },
  notes: '',
  notesUpdatedAt: m.startedAt,
  agenda: [],
  actionItems: [],
  files: [],
}));

export const wmwProgramme: Programme = {
  id: WMW_PROGRAMME_ID,
  name: 'Women Mentoring Women',
  ownerId: wmwPeople.find((p) => p.role === 'mentor')?.id ?? '',
  institutionId: WMW_INSTITUTION_ID,
  createdAt: daysAgo(200),
};

const wmwMentors = wmwPeople.filter((p) => p.role === 'mentor');
const wmwMentees = wmwPeople.filter((p) => p.role === 'mentee');
/**
 * The one completion figure the source data actually supports: the share of
 * mentees who received a completion certificate (see `wmw-certificates.json`
 * / `certificateSent`). The other `Institution.metrics` fields — publications,
 * residency match rate, first-choice placement, a prior-period comparison —
 * have no equivalent in the WMW spreadsheets, so they are left at 0 rather
 * than invented. Update them here if that data becomes available.
 */
const completionRate = wmwMentees.length
  ? +((menteeHasCertificate.size / wmwMentees.length) * 100).toFixed(1)
  : 0;

export const wmwInstitution: Institution = {
  id: WMW_INSTITUTION_ID,
  name: 'Women Mentoring Women — Global Programme',
  shortName: 'WMW Global',
  type: 'hospital',
  country: 'Global',
  metrics: {
    activeMentors: wmwMentors.length,
    activeMentees: wmwMentees.length,
    publicationsYtd: 0,
    programCompletion: completionRate,
    programCompletionPrev: completionRate,
    residencyMatchRate: 0,
    firstChoicePlacement: 0,
  },
};
