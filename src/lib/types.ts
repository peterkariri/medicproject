/** Domain model for the GHMP Career Intelligence platform. */

export type Role = 'mentee' | 'mentor' | 'coordinator' | 'institution' | 'admin';

export const ROLES: Role[] = ['mentee', 'mentor', 'coordinator', 'institution', 'admin'];

export type Specialty =
  | 'Internal Medicine'
  | 'Cardiology'
  | 'Neurology'
  | 'Oncology'
  | 'Surgery'
  | 'Pediatric Surgery'
  | 'Pediatrics'
  | 'Emergency Medicine'
  | 'Psychiatry'
  | 'Global Health';

export interface Person {
  id: string;
  name: string;
  role: Role;
  /** Job title as shown in the UI, e.g. "Senior Cardiologist". */
  title: string;
  specialty: Specialty;
  /** Training stage — "PGY-2", "M4", "Attending", "—". */
  stage: string;
  institutionId: string;
  location: string;
  languages: string[];
  interests: string[];
  email: string;
  /** Mentors only: maximum concurrent mentees. */
  capacity?: number;
  /** Mentors only: 0–100 aggregate mentorship impact. */
  impactScore?: number;
  /** Mentors only: cumulative hours contributed year to date. */
  mentorshipHoursYtd?: number;
}

export type MentorshipStatus = 'active' | 'paused' | 'completed';

export interface Mentorship {
  id: string;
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
export interface CallSession {
  id: string;
  mentorshipId: string;
  startedBy: string;
  startedAt: string;
  endedAt: string | null;
  durationMin: number | null;
  meetingId: string | null;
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

export interface MatchResult {
  mentorId: string;
  menteeId: string;
  score: number;
  reasons: MatchReason[];
  concerns: string[];
  capacityUsed: number;
  capacityTotal: number;
  projectedUplift: number;
}
