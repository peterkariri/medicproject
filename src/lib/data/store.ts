import * as seed from '../seed';
import type {
  ArchiveEntry,
  CallSession,
  Campaign,
  Competency,
  Conference,
  Goal,
  Grant,
  Insight,
  Institution,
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
  SupportArticle,
  SupportTicket,
  Workspace,
} from '../types';

/**
 * The working set the application reads from.
 *
 * With Supabase configured this is a per-request snapshot: `hydrate()` fills it
 * from Postgres at the start of every request and writes go through to the
 * database (see `./persist`). Without credentials it is the seeded in-memory
 * store the app has always used, which keeps the product runnable — and the
 * test suite green — with no database attached.
 */

export interface Intervention {
  id: string;
  mentorshipId: string;
  note: string;
  createdAt: string;
}

export interface ApprovedMatch {
  id: string;
  menteeId: string;
  mentorId: string;
  score: number;
  createdAt: string;
}

export interface Store {
  people: Person[];
  mentorships: Mentorship[];
  meetings: Meeting[];
  workspaces: Workspace[];
  goals: Goal[];
  milestones: Milestone[];
  competencies: Competency[];
  researchProjects: ResearchProject[];
  publications: Publication[];
  grants: Grant[];
  conferences: Conference[];
  institutions: Institution[];
  notifications: Notification[];
  insights: Insight[];
  networkConnections: NetworkConnection[];
  networkEvents: NetworkEvent[];
  archiveEntries: ArchiveEntry[];
  supportArticles: SupportArticle[];
  interventions: Intervention[];
  approvedMatches: ApprovedMatch[];
  messages: Message[];
  campaigns: Campaign[];
  tickets: SupportTicket[];
  calls: CallSession[];
}

export function createStore(): Store {
  return {
    people: [...seed.people, ...seed.generatedPeople],
    mentorships: [...seed.mentorships, ...seed.generatedMentorships],
    meetings: [...seed.meetings],
    workspaces: seed.workspaces.map((w) => ({
      ...w,
      agenda: w.agenda.map((a) => ({ ...a })),
      actionItems: w.actionItems.map((a) => ({ ...a })),
      files: w.files.map((f) => ({ ...f })),
    })),
    goals: seed.goals.map((g) => ({ ...g })),
    milestones: [...seed.milestones],
    competencies: [...seed.competencies],
    researchProjects: [...seed.researchProjects],
    publications: [...seed.publications],
    grants: [...seed.grants],
    conferences: [...seed.conferences],
    institutions: [...seed.institutions],
    notifications: seed.notifications.map((n) => ({ ...n })),
    insights: seed.insights.map((i) => ({ ...i })),
    networkConnections: seed.networkConnections.map((c) => ({ ...c })),
    networkEvents: [...seed.networkEvents],
    archiveEntries: [...seed.archiveEntries],
    supportArticles: [...seed.supportArticles],
    interventions: [],
    approvedMatches: [],
    messages: seed.messages.map((m) => ({ ...m, readBy: [...m.readBy] })),
    campaigns: [],
    tickets: [],
    calls: [],
  };
}

const globalStore = globalThis as unknown as { __ghmpStore?: Store };

/**
 * Reuses the store across dev-server reloads, backfilling any collection added
 * since the running instance was created — otherwise a hot reload that
 * introduces a new collection would read `undefined` until a full restart.
 */
function resolveStore(): Store {
  const existing = globalStore.__ghmpStore;
  if (!existing) return (globalStore.__ghmpStore = createStore());

  const fresh = createStore();
  (Object.keys(fresh) as (keyof Store)[]).forEach((key) => {
    if (existing[key] === undefined) {
      Object.assign(existing, { [key]: fresh[key] });
    }
  });
  return existing;
}

export const store: Store = resolveStore();

/** Replaces one collection wholesale — used by `hydrate()`. */
export function setCollection<K extends keyof Store>(key: K, rows: Store[K]) {
  store[key] = rows;
}

export const nextId = (prefix: string) =>
  `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;

/** Test-only: restores the seeded state. */
export function resetStore() {
  globalStore.__ghmpStore = createStore();
  Object.assign(store, globalStore.__ghmpStore);
}
