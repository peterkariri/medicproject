import { AsyncLocalStorage } from 'node:async_hooks';
import * as seed from '../seed';
import { wmwInstitution, wmwMentorships, wmwPeople, wmwProgramme } from './wmw-seed';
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
  Programme,
  Invite,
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
  /** Tenants. Every person and mentorship belongs to exactly one. */
  programmes: Programme[];
  invites: Invite[];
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
    programmes: [...seed.programmes, wmwProgramme],
    invites: [],
    people: [...seed.people, ...seed.generatedPeople, ...wmwPeople],
    mentorships: [...seed.mentorships, ...seed.generatedMentorships, ...wmwMentorships],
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
    institutions: [...seed.institutions, wmwInstitution],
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

/** The process-wide fallback: seeded data, and what tests and scripts use. */
const baseStore: Store = resolveStore();

/**
 * Per-request isolation.
 *
 * `hydrate()` replaces whole collections, and route handlers mutate them. With
 * a single module-level object that is a data race the moment two requests
 * overlap: request A's hydrate swaps `store.messages` out from under request
 * B mid-render, and a write made by B can be discarded by A's refetch. On a
 * serverless host with one instance per concurrent request that mostly hides;
 * on a long-lived Node server under real traffic it does not.
 *
 * Each request now runs inside `runWithStore()`, which gives it its own Store
 * object. `store` below is a proxy that resolves to whichever store belongs to
 * the currently executing request — so the ~900 lines of `db.ts` that read
 * `store.people` keep working untouched, and anything outside a request (tests,
 * seed scripts) transparently gets the process-wide one.
 */
interface RequestScope {
  store: Store;
  /** Collections already fetched during this request. */
  loaded: Set<keyof Store>;
}

const requestScope = new AsyncLocalStorage<RequestScope>();

const activeStore = (): Store => requestScope.getStore()?.store ?? baseStore;

/** Runs `fn` with a store private to this request. */
export function runWithStore<T>(fn: () => Promise<T>): Promise<T> {
  // Starts from the seeded shape; `hydrate()` then fills it from Postgres.
  return requestScope.run({ store: createStore(), loaded: new Set() }, fn);
}

/** True when the caller is inside a request-scoped store. */
export const hasRequestStore = () => requestScope.getStore() !== undefined;

/**
 * Narrows a hydration request to the collections this request has not fetched
 * yet, and records them as fetched.
 *
 * A handler routinely guards twice — once for the session, once for the record
 * — and each guard hydrates. Without this, `/api/messages` paid for its three
 * tables twice over. Outside a request scope nothing is remembered, so tests
 * and scripts always get a fresh read.
 */
export function claimUnloaded(collections: (keyof Store)[]): (keyof Store)[] {
  const scope = requestScope.getStore();
  if (!scope) return collections;

  const pending = collections.filter((name) => !scope.loaded.has(name));
  pending.forEach((name) => scope.loaded.add(name));
  return pending;
}

export const store: Store = new Proxy({} as Store, {
  get: (_target, key) => activeStore()[key as keyof Store],
  set: (_target, key, value) => {
    Object.assign(activeStore(), { [key as string]: value });
    return true;
  },
  has: (_target, key) => key in activeStore(),
  ownKeys: () => Reflect.ownKeys(activeStore()),
  getOwnPropertyDescriptor: (_target, key) =>
    Reflect.getOwnPropertyDescriptor(activeStore(), key),
});

/** Replaces one collection wholesale — used by `hydrate()`. */
export function setCollection<K extends keyof Store>(key: K, rows: Store[K]) {
  activeStore()[key] = rows;
}

export const nextId = (prefix: string) =>
  `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;

/** Test-only: restores the seeded state on whichever store is active. */
export function resetStore() {
  const fresh = createStore();
  const target = activeStore();
  if (target === baseStore) globalStore.__ghmpStore = target;
  Object.assign(target, fresh);
}
