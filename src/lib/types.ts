import type { PersonCategory } from './categories';
/** Domain model for the GHMP Career Intelligence platform. */

export type Role = 'mentee' | 'mentor' | 'coordinator' | 'institution' | 'admin';

export const ROLES: Role[] = ['mentee', 'mentor', 'coordinator', 'institution', 'admin'];

/** Every specialty, as a value — what profile edits are validated against. */
export const SPECIALTIES = [
  'Internal Medicine',
  'Cardiology',
  'Neurology',
  'Oncology',
  'Surgery',
  'Pediatric Surgery',
  'Pediatrics',
  'Emergency Medicine',
  'Psychiatry',
  'Global Health',
] as const;

export type Specialty = (typeof SPECIALTIES)[number];

/**
 * A mentorship programme — the tenant boundary of the platform.
 *
 * A coordinator creates one when they register, and everyone else reaches it
 * by redeeming an invite. Every `Person` and `Mentorship` belongs to exactly
 * one, and the programme id is what separates one customer's data from
 * another's: without it a new coordinator would open their console onto every
 * pairing on the platform.
 *
 * An institution can run several — a teaching hospital typically has one per
 * cohort or department — which is why this is its own entity rather than
 * `institutionId` doing double duty.
 */
export interface Programme {
  id: string;
  name: string;
  /** The coordinator who created it. */
  ownerId: string;
  institutionId: string;
  createdAt: string;
}

export type InviteRole = Extract<Role, 'mentor' | 'mentee' | 'coordinator'>;

/**
 * A pending login for a person who already exists.
 *
 * This app has no self-service sign-up (see `SELF_SERVICE_ROLES` in
 * `@/lib/roles`): the only way anyone gets a working account is an admin
 * importing an application roster, at which point every imported row is
 * both a `Person` (created immediately, so coordinators can start assigning
 * and matching) and an `Invite` (a claim link emailed to that person). The
 * `code` is embedded in that link — redeeming it creates the `User` that
 * lets `personId` log in. Invites are single-use and bound to one address,
 * so a forwarded link cannot be claimed by somebody else.
 */
export type PostStatus = 'draft' | 'published';

/** A message sent through the public contact form. */
export type InquiryStatus = 'new' | 'replied' | 'archived';

export interface Inquiry {
  id: string;
  name: string;
  email: string;
  message: string;
  status: InquiryStatus;
  /** Whether the notification email to the team inbox went out. */
  emailed: boolean;
  createdAt: string;
}

/**
 * One anonymous, aggregate analytics event: a public page read, or a topic
 * the site assistant was asked about. Deliberately carries no visitor
 * identifier of any kind — no cookie, IP or user agent.
 */
export type SiteEventKind = 'page_view' | 'assistant';

export interface SiteEvent {
  id: string;
  kind: SiteEventKind;
  /** page_view: the path read. assistant: the topic answered, or "unanswered". */
  label: string;
  createdAt: string;
}

/**
 * A blog post, authored in the admin console.
 *
 * `body` is Markdown. It is rendered to React elements by `renderMarkdown`,
 * never to an HTML string — so a post cannot carry script into a reader's
 * browser even if an author account is compromised.
 */
export interface Post {
  id: string;
  programmeId: string;
  /** The public URL segment. Unique, case-insensitively. */
  slug: string;
  title: string;
  /** Shown on the index and used as the meta description. */
  excerpt: string;
  body: string;
  coverImage: string | null;
  tags: string[];
  status: PostStatus;
  authorId: string | null;
  /** Denormalised so a post keeps its byline if the account is deleted. */
  authorName: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** A role someone may request for themselves through the public signup form. */
export type ApplicationRole = 'mentor' | 'mentee';

export type ApplicationStatus = 'pending' | 'approved' | 'rejected';

/**
 * Someone asking for an account, before an admin has decided.
 *
 * Kept apart from `Person` and `User` on purpose: a rejected application must
 * never reach the roster, the statistics or the matching pool, and signup
 * cannot be made to invent an `institutions` row to satisfy the NOT NULL
 * foreign key on `people."institutionId"`. Approval is what creates both
 * records, together.
 */
export interface Application {
  id: string;
  programmeId: string;
  name: string;
  /** Lower-cased at creation. */
  email: string;
  requestedRole: ApplicationRole;
  /** Free text — the applicant cannot know an `institutions` row id. */
  institutionName: string;
  specialty: string;
  stage: string;
  location: string;
  motivation: string | null;
  status: ApplicationStatus;
  createdAt: string;
  reviewedAt: string | null;
  /** The admin user id that approved or rejected. */
  reviewedBy: string | null;
  reviewNote: string | null;
  /** The User id created on approval. */
  createdUserId: string | null;
}

export interface Invite {
  id: string;
  programmeId: string;
  /** The already-existing profile this invite grants a login for. */
  personId: string;
  /** Lower-cased at creation; the address that may redeem this invite. */
  email: string;
  role: InviteRole;
  code: string;
  /** The admin user id that triggered the import/invite. */
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  acceptedAt: string | null;
  /** The User id created when the invite was redeemed. */
  acceptedBy: string | null;
  revokedAt: string | null;
}

export interface Person {
  id: string;
  name: string;
  role: Role;
  /** Job title as shown in the UI, e.g. "Senior Cardiologist". */
  title: string;
  specialty: Specialty;
  /** Training stage — "PGY-2", "M4", "Attending", "—". */
  stage: string;
  /** The programme this person belongs to — see {@link Programme}. */
  programmeId: string;
  institutionId: string;
  location: string;
  /** Optional numeric timezone offset in hours from UTC (e.g. -5, 1). */
  timezoneOffset?: number;
  languages: string[];
  interests: string[];
  email: string;
  /** Mentors only: maximum concurrent mentees. */
  capacity?: number;
  /** Mentors only: 0–100 aggregate mentorship impact. */
  impactScore?: number;
  /** Mentors only: cumulative hours contributed year to date. */
  mentorshipHoursYtd?: number;
  /**
   * The coordinator responsible for onboarding/following up this record —
   * set once, at creation, by the round-robin distribution in
   * `distributeEqually()`. Ownership for triage, not a visibility filter:
   * every coordinator in the programme still has oversight of every pairing
   * (see `access.ts`); this is what lets a coordinator's console show
   * "assigned to you" as a real, persisted fact instead of the one-time
   * import toast it used to be.
   */
  assignedCoordinatorId?: string;
  /**
   * When this record entered the system — set once, at creation, and never
   * touched again. Backs the FIFO ordering `matching/batch` promises:
   * without a real timestamp, "process mentees in application order" is a
   * claim the code can't actually keep, since array/query order isn't a
   * guarantee. Optional only because rows seeded before this field existed
   * have none; batch matching treats a missing value as "oldest".
   */
  appliedAt?: string;
  /**
   * The cohort years this person took part in, e.g. ["2026–27"]. A list
   * because a mentor can return for a second year without a second account.
   * Empty or missing means untagged: imported before cohorts existed.
   */
  cohorts?: string[];
  /** Set when an admin blocks them: no sign-in, invites, matching or letters. */
  blockedAt?: string | null;
  /**
   * General programme or Women Mentoring Women — the form they applied
   * through. Missing means General (see `categoryOf`).
   */
  category?: PersonCategory;
}

/**
 * One intake year. People and pairings are tagged with its label rather than
 * deleted when the next year starts, so every year's records stay.
 * At most one is `active`: the year the consoles show by default.
 */
export interface Cohort {
  id: string;
  label: string;
  active: boolean;
  createdAt: string;
}

export type MentorshipStatus = 'active' | 'paused' | 'completed';

export interface Mentorship {
  id: string;
  /** The programme both parties belong to — see {@link Programme}. */
  programmeId: string;
  mentorId: string;
  menteeId: string;
  track: string;
  startedAt: string;
  status: MentorshipStatus;
  sessionsCompleted: number;
  sessionsPlanned: number;
  messagesLast30d: number;
  lastActivityAt: string;
  goalsCompleted: number;
  goalsTotal: number;
  missedMeetings: number;
  /** Qualitative signals surfaced by the platform, e.g. "flagged-communication". */
  flags: string[];
  /** Mentor-assessed clinical progression, 0–100. Distinct from mentorship health. */
  clinicalHealth: number;
  /** Research trajectory for this pairing, 0–100. */
  researchProgress: number;
  /** The cohort year this pairing belongs to; missing on older rows. */
  cohort?: string | null;
}

export type MeetingStatus = 'scheduled' | 'completed' | 'cancelled';

export interface Meeting {
  id: string;
  mentorshipId: string;
  title: string;
  startsAt: string;
  durationMin: number;
  status: MeetingStatus;
  modality: 'video' | 'in-person';
  /**
   * External conferencing link (Google Meet, Zoom, Teams). Optional: a pairing
   * that meets in the in-app room, or in person, leaves this null.
   */
  joinUrl?: string | null;
}

export interface AgendaItem {
  id: string;
  text: string;
  done: boolean;
}

export interface ActionItem {
  id: string;
  text: string;
  dueAt: string | null;
  assigneeId: string;
  done: boolean;
}

export type FileKind = 'pdf' | 'image' | 'doc' | 'data';

export interface SharedFile {
  id: string;
  name: string;
  kind: FileKind;
  sizeKb: number;
  uploadedAt: string;
  uploadedBy: string;
}

export interface MeetingSynthesis {
  sessionDate: string;
  paragraphs: string[];
  keyTakeaway: string;
  tags: string[];
}

export interface Workspace {
  mentorshipId: string;
  synthesis: MeetingSynthesis;
  notes: string;
  notesUpdatedAt: string;
  agenda: AgendaItem[];
  actionItems: ActionItem[];
  files: SharedFile[];
}

export type GoalStatus = 'pending' | 'approved' | 'rejected';

export interface Goal {
  id: string;
  mentorshipId: string;
  menteeId: string;
  title: string;
  detail: string;
  submittedAt: string;
  status: GoalStatus;
}

export type MilestoneStatus = 'completed' | 'current' | 'upcoming';

export interface Milestone {
  id: string;
  userId: string;
  title: string;
  description: string;
  period: string;
  status: MilestoneStatus;
  /** 0–100, only meaningful for `current`. */
  progress: number;
  dueLabel: string;
}

export interface Competency {
  id: string;
  userId: string;
  label: string;
  value: number;
  unit: '%' | 'h';
  note: string;
  tone: 'primary' | 'secondary' | 'info';
}

export type ProjectStage =
  | 'Data Collection'
  | 'IRB Pending'
  | 'Analysis'
  | 'Drafting'
  | 'Under Review'
  | 'Published';

export interface ResearchProject {
  id: string;
  ownerId: string;
  title: string;
  stage: ProjectStage;
  coAuthorIds: string[];
  extraAuthors: number;
  deadlineLabel: string;
  urgent: boolean;
}

export interface Publication {
  id: string;
  ownerId: string;
  title: string;
  journal: string;
  date: string;
  impactFactor: number;
  citations: number;
  coAuthorIds: string[];
  status: 'published' | 'in-review';
  fundingLabel?: string;
}

export interface Grant {
  id: string;
  title: string;
  funder: string;
  amountLabel: string;
  description: string;
  matchScore: number;
  dueLabel: string;
  urgent: boolean;
}

export type ConferenceStatus = 'accepted' | 'abstract-due' | 'submitted';

export interface Conference {
  id: string;
  name: string;
  location: string;
  dateLabel: string;
  status: ConferenceStatus;
  note: string;
}

export interface Institution {
  id: string;
  name: string;
  shortName: string;
  type: 'hospital' | 'medical-school';
  country: string;
  metrics: {
    programCompletion: number;
    programCompletionPrev: number;
    publicationsYtd: number;
    residencyMatchRate: number;
    firstChoicePlacement: number;
    activeMentors: number;
    activeMentees: number;
  };
}

export interface Notification {
  id: string;
  audience: Role[];
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  tone: 'info' | 'success' | 'risk' | 'error';
  href?: string;
}

export interface Insight {
  id: string;
  audience: Role[];
  eyebrow: string;
  title: string;
  body: string;
  primaryAction: string;
  secondaryAction: string;
  dismissed: boolean;
}

export interface SeriesPoint {
  label: string;
  value: number;
  secondary?: number;
}

export interface NetworkConnection {
  id: string;
  personId: string;
  relationship: string;
  mutuals: number;
  status: 'connected' | 'suggested' | 'pending';
  reason: string;
}

export interface NetworkEvent {
  id: string;
  name: string;
  location: string;
  dateLabel: string;
  attendees: number;
  tag: string;
}

export interface ArchiveEntry {
  id: string;
  title: string;
  kind: 'mentorship' | 'session' | 'project' | 'report';
  closedAt: string;
  summary: string;
}

export interface SupportArticle {
  id: string;
  category: string;
  question: string;
  answer: string;
}

/** Direct message inside a mentorship thread. */
export interface Message {
  id: string;
  mentorshipId: string;
  authorId: string;
  body: string;
  createdAt: string;
  readBy: string[];
}

/** Recruitment drive opened from a coordinator insight. */
export interface Campaign {
  id: string;
  title: string;
  specialty: Specialty | 'All specialties';
  target: number;
  note: string;
  createdBy: string;
  createdAt: string;
  status: 'running' | 'closed';
}

export interface SupportTicket {
  id: string;
  personId: string;
  category: string;
  subject: string;
  body: string;
  createdAt: string;
  status: 'open' | 'answered';
}

/** A video session opened from a workspace. Ending one logs real progress. */
/** One stay in a call: someone joined, and (once gone) left. */
export interface CallAttendance {
  personId: string;
  joinedAt: string;
  /** Last check-in from their browser; a stay with no check-in for a while has ended. */
  lastSeenAt: string;
  leftAt: string | null;
}

export interface CallSession {
  id: string;
  mentorshipId: string;
  startedBy: string;
  startedAt: string;
  endedAt: string | null;
  /** Minutes the mentor and SYP were in the call together (wall time for older calls). */
  durationMin: number | null;
  meetingId: string | null;
  /** Who was in the video call and when. Empty for calls from before video. */
  attendance?: CallAttendance[];
  /** Whether it counted as a session: both were in it together long enough. */
  held?: boolean | null;
}

export interface ChatMessage {
  id: string;
  author: 'user' | 'coach';
  text: string;
  createdAt: string;
  /** Suggested follow-up prompts offered alongside a coach reply. */
  suggestions?: string[];
}

/* -------------------------------------------------------------------------- */
/* Derived / view models                                                       */
/* -------------------------------------------------------------------------- */

export type HealthBand = 'healthy' | 'steady' | 'at-risk';

export interface HealthResult {
  score: number;
  band: HealthBand;
  label: string;
  /** Ordered, human-readable contributions — used by the AI coach and tooltips. */
  factors: { label: string; delta: number; detail: string }[];
  daysInactive: number;
}

export interface MatchReason {
  title: string;
  detail: string;
  weight: number;
}

/** The five declared features. No other input reaches a score. */
export type MatchFeature = 'specialty' | 'interests' | 'capacity' | 'language' | 'timezone';

export type MatchWeights = Record<MatchFeature, number>;

/**
 * A versioned set of weights.
 *
 * Weights are not a constant because different programmes need different ones —
 * language carries more in Francophone contexts, geography less where cohorts
 * are remote. More importantly, a decision made under one weighting must stay
 * explainable after the weighting changes, so every decision records the policy
 * that produced it rather than the app assuming today's weights applied.
 */
export interface MatchingPolicy {
  id: string;
  version: number;
  label: string;
  weights: MatchWeights;
  /** Which programme or country this applies to; null is the platform default. */
  scope: string | null;
  effectiveFrom: string;
  /** Why these weights — read by auditors, so it is required. */
  rationale: string;
}

export interface MatchResult {
  mentorId: string;
  menteeId: string;
  score: number;
  reasons: MatchReason[];
  concerns: string[];
  capacityUsed: number;
  capacityTotal: number;
  projectedUplift: number;
  /** The policy this score was computed under. */
  policyId: string;
  policyVersion: number;
  /** Weighted points each feature contributed. Sums to `score` before rounding. */
  contributions: MatchWeights;
}

/** Whether a coordinator took the engine's advice or went their own way. */
export type MatchDecisionType = 'accepted-recommendation' | 'manual-override';

/**
 * A recorded pairing decision, with enough provenance to reconstruct it later.
 *
 * The bare `{ mentee, mentor, score }` this replaces could not answer the
 * questions an audit actually asks: under which weights, was this what the
 * engine suggested, who signed it off, and if they overrode the engine, why.
 *
 * `recommendationRank` and `decisionType` together also measure something the
 * programme needs on its own terms: how often the engine agrees with the
 * coordinators whose manual judgement it is replacing. High agreement is
 * evidence the automation is faithful; systematic disagreement is a finding
 * about the weights, the humans, or both.
 */
export interface MatchDecision {
  id: string;
  menteeId: string;
  mentorId: string;
  score: number;
  policyId: string;
  policyVersion: number;
  contributions: MatchWeights;
  /** 1-based position in the ranked list, or null if never recommended. */
  recommendationRank: number | null;
  decisionType: MatchDecisionType;
  /** Person id of the coordinator or admin who approved it. */
  decidedBy: string;
  /** Required when overriding the engine, so the reason survives the decision. */
  overrideReason: string | null;
  createdAt: string;
}

/* -------------------------------------------------------------------------- */
/* Learning modules (two tracks, under Career Roadmap)                         */
/* -------------------------------------------------------------------------- */

/**
 * One stage of a track. Admins build two tracks, General and WMW; every SYP
 * works through the track of the form they came through, in `position` order,
 * each stage opening once the one before it is complete.
 */
export interface LmsModule {
  id: string;
  track: 'general' | 'wmw';
  title: string;
  description: string;
  position: number;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * A PDF an admin uploaded (kept in storage) or a link to a video or page
 * elsewhere. Videos are never stored, only linked.
 */
export interface LmsResource {
  id: string;
  moduleId: string;
  kind: 'pdf' | 'link';
  title: string;
  /** What to do with it, in a line or two; '' for none. */
  note: string;
  /** Links only. */
  url: string | null;
  /** PDFs only: the object's path in the `lms-files` bucket. */
  filePath: string | null;
  fileName: string | null;
  fileSize: number | null;
  position: number;
  createdAt: string;
}

/** One mentee's progress through one module. */
export interface LmsProgress {
  id: string;
  moduleId: string;
  menteeId: string;
  completedResourceIds: string[];
  completedAt: string | null;
  /** Who marked it complete: the SYP, or their mentor. */
  completedBy: string | null;
  /** Set when the mentor opened the module by hand, ahead of the one before. */
  unlockedAt: string | null;
  unlockedBy: string | null;
  updatedAt: string;
}

/* -------------------------------------------------------------------------- */
/* Broadcasts (under Messages)                                                 */
/* -------------------------------------------------------------------------- */

/**
 * One message from one sender to a group: admin to mentors, SYPs and/or
 * coordinators; a coordinator to their programme's mentors; a mentor to their
 * own SYPs. Recipients are fixed when it is sent. Nobody replies to it.
 */
export interface Broadcast {
  id: string;
  authorId: string | null;
  authorRole: Role;
  audience: Role[];
  /** Admins may narrow to one form's people; null for everyone. */
  category: 'general' | 'wmw' | null;
  title: string;
  body: string;
  recipientIds: string[];
  readBy: string[];
  /** The sender asked for an email copy too; `emailedIds` is who has had it. */
  emailWanted: boolean;
  emailedIds: string[];
  createdAt: string;
}
