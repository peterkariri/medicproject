import { AsyncLocalStorage } from 'node:async_hooks';
import { cache } from 'react';
import { isSupabaseConfigured } from '../supabase';
import * as seed from '../seed';
import { wmwInstitution, wmwMentorships, wmwPeople, wmwProgramme, wmwWorkspaces } from './wmw-seed';
import type {
  Application,
  Broadcast,
  ArchiveEntry,
  CallSession,
  Cohort,
  Campaign,
  Competency,
  Conference,
  Goal,
  Grant,
  Inquiry,
  Insight,
  Institution,
  Invite,
  LmsModule,
  LmsProgress,
  LmsResource,
  Meeting,
  Mentorship,
  Message,
  Milestone,
  NetworkConnection,
  NetworkEvent,
  Notification,
  Person,
  Post,
  Programme,
  Publication,
  ResearchProject,
  SiteEvent,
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
  /** Intake years — see {@link Cohort}. */
  cohorts: Cohort[];
  invites: Invite[];
  applications: Application[];
  posts: Post[];
  inquiries: Inquiry[];
  siteEvents: SiteEvent[];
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
  /** Learning modules mentors build for their mentees — see `@/lib/lms`. */
  lmsModules: LmsModule[];
  lmsResources: LmsResource[];
  lmsProgress: LmsProgress[];
  /** One-to-many messages under Messages — see `@/lib/broadcasts`. */
  broadcasts: Broadcast[];
}

export function createStore(): Store {
  return {
    programmes: [...seed.programmes, wmwProgramme],
    cohorts: [],
    invites: [],
    applications: [],
    posts: [],
    inquiries: [],
    siteEvents: [],
    // Copies of each record, not just of the lists: writes change records in
    // place (a person's cohorts, a pairing's status), and a reset must not
    // inherit them from the seed objects the last run edited.
    people: [...seed.people, ...seed.generatedPeople, ...wmwPeople].map((p) => ({ ...p })),
    mentorships: [...seed.mentorships, ...seed.generatedMentorships, ...wmwMentorships].map((m) => ({ ...m })),
    meetings: [...seed.meetings],
    workspaces: [
      ...seed.workspaces.map((w) => ({
        ...w,
        agenda: w.agenda.map((a) => ({ ...a })),
        actionItems: w.actionItems.map((a) => ({ ...a })),
        files: w.files.map((f) => ({ ...f })),
      })),
      ...wmwWorkspaces,
    ],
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
    lmsModules: [],
    lmsResources: [],
    lmsProgress: [],
    broadcasts: [],
  };
}

/**
 * The per-request starting point when Supabase *is* configured — every
 * collection `hydrate()` is responsible for starts empty rather than
 * pre-filled with demo people and mentorships.
 *
 * This is not cosmetic. `hydrate()` tolerates a partial failure on any one
 * collection (a transient Supabase hiccup shouldn't blank an entire
 * dashboard) by leaving that collection exactly as this function set it and
 * rendering anyway. If that starting point were `createStore()`'s seeded
 * data, the same hiccup that used to make a single record disappear would
 * instead make the whole page quietly show "Dr. Sarah Chen" and a dozen
 * other fabricated people — a data-integrity problem far worse than an
 * empty state, and one nobody would notice from the UI alone. `programmes`
 * and `invites` are the two collections hydrate() never touches (programmes
 * are a structural/tenant concept, not a live table), so they keep their
 * seeded values here same as createStore() — there is nothing to protect
 * them from.
 */
function emptyStore(): Store {
  return {
    programmes: [...seed.programmes, wmwProgramme],
    cohorts: [],
    invites: [],
    applications: [],
    posts: [],
    inquiries: [],
    siteEvents: [],
    people: [],
    mentorships: [],
    meetings: [],
    workspaces: [],
    goals: [],
    milestones: [],
    competencies: [],
    researchProjects: [],
    publications: [],
    grants: [],
    conferences: [],
    institutions: [],
    notifications: [],
    insights: [],
    networkConnections: [],
    networkEvents: [],
    archiveEntries: [],
    supportArticles: [],
    interventions: [],
    approvedMatches: [],
    messages: [],
    campaigns: [],
    tickets: [],
    calls: [],
    lmsModules: [],
    lmsResources: [],
    lmsProgress: [],
    broadcasts: [],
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
 * Two mechanisms cover the two ways a request runs in this app, because
 * neither alone covers both:
 *
 *   - API routes (`route.ts`) are wrapped in `runWithStore()`, an
 *     `AsyncLocalStorage` scope. That works because a route handler is a
 *     single function Next.js calls directly — the whole handler runs inside
 *     one continuous async call chain we control.
 *   - Pages and layouts are Server Components. Next.js resets the async
 *     context between a layout and the page it renders as `children` — an
 *     `AsyncLocalStorage` scope opened in `layout.tsx` does not reach
 *     `page.tsx` (verified directly: `hasRequestStore()` reads `true` in the
 *     layout and `false` in the very page it renders). `React.cache()` is
 *     the mechanism Next.js actually guarantees spans one request's whole
 *     Server Component tree — it exists specifically for this — so it
 *     stands in as the second scope.
 *
 * `store` below is a proxy that resolves to whichever of the two scopes is
 * active, and falls back to the process-wide store only when neither is —
 * tests and standalone scripts, which call `db.ts` directly without going
 * through a route or a render.
 */
interface RequestScope {
  store: Store;
  /**
   * Each collection's fetch for this request, started or finished. Holding
   * the promise, not just a flag, is what lets a second caller wait for a
   * load that is still in flight instead of reading the empty collection.
   */
  loads: Map<keyof Store, Promise<void>>;
  /**
   * The cohort the viewer picked to look at (the `ghmp_cohort` cookie), read
   * once by `hydrate()`. Undefined means "the current cohort".
   */
  cohortView?: string;
}

const requestScope = new AsyncLocalStorage<RequestScope>();

/**
 * One store per Server Component render pass (i.e., per request), shared by
 * a layout and every page/component it renders. Built lazily, on first use,
 * and behind a try/catch: outside Next's React Server build — a Vitest run,
 * a standalone script — `cache` either isn't exported or isn't backed by an
 * active render, so both constructing it and calling the result can throw.
 * Either way those callers fall through to the process-wide store below,
 * same as before this existed.
 */
let getRenderScope: (() => RequestScope) | null | undefined;

function renderScope(): RequestScope | null {
  if (getRenderScope === undefined) {
    try {
      getRenderScope = cache((): RequestScope => ({ store: scopedStore(), loads: new Map() }));
    } catch {
      getRenderScope = null;
    }
  }
  if (!getRenderScope) return null;
  try {
    return getRenderScope();
  } catch {
    return null;
  }
}

/**
 * The store a fresh request scope should start from.
 *
 * With Supabase configured, `hydrate()` repopulates collections from Postgres
 * on every request, and two overlapping requests must not step on each
 * other's hydration mid-render — that race is exactly what per-request
 * isolation (a throwaway `createStore()`) exists to prevent.
 *
 * Without Supabase, nothing ever repopulates a throwaway store — `hydrate()`
 * no-ops — so a throwaway per-request store is not isolation, it is data
 * loss: a write made during one request (create a person, approve a match,
 * import mentors) was mutating an object nothing else would ever read, and
 * vanished the instant the request ended. There is no concurrent-hydrate
 * race to guard against here, so every request shares the one persistent
 * process-wide store instead — matching what the README documents ("module
 * singletons pinned to globalThis") and what `activeStore()`'s own fallback
 * already assumed every non-request caller (tests, scripts) gets.
 */
function scopedStore(): Store {
  return isSupabaseConfigured() ? emptyStore() : baseStore;
}

function currentScope(): RequestScope | null {
  const apiScope = requestScope.getStore();
  if (apiScope) return apiScope;
  return renderScope();
}

const activeStore = (): Store => currentScope()?.store ?? baseStore;

/** Runs `fn` with a request-scoped store. Used by API routes — see `scopedStore()`. */
export function runWithStore<T>(fn: () => Promise<T>): Promise<T> {
  return requestScope.run({ store: scopedStore(), loads: new Map() }, fn);
}

/** The cohort the viewer picked for this request, if any — see `RequestScope.cohortView`. */
export const getCohortViewChoice = (): string | undefined => currentScope()?.cohortView;

export function setCohortViewChoice(view: string | undefined) {
  const scope = currentScope();
  if (scope) scope.cohortView = view;
}

/** True when the caller is inside a request-scoped store, of either kind. */
export const hasRequestStore = () => currentScope() !== null;

/**
 * Loads each collection at most once per request, and makes every caller wait
 * for the load it depends on — whether it started that load or not.
 *
 * A handler routinely guards twice — once for the session, once for the record
 * — and each guard hydrates; without sharing, `/api/messages` paid for its
 * three tables twice over. Sharing alone isn't enough, though: a layout and
 * its page render *concurrently* in the App Router, so the page's hydrate can
 * run while the layout's fetch of the same table is still in flight. This
 * used to mark a collection loaded when its fetch *started*, so the page was
 * told "already loaded" and read an empty table — the intermittent "signed in
 * but bounced to /login" and empty-dashboard reports. Handing back the
 * in-flight promise closes that gap.
 *
 * Outside a request scope nothing is remembered, so tests and scripts always
 * get a fresh read.
 */
export function loadOnce(
  collections: (keyof Store)[],
  load: (name: keyof Store) => Promise<void>,
): Promise<PromiseSettledResult<void>[]> {
  const scope = currentScope();
  if (!scope) return Promise.allSettled(collections.map(load));

  return Promise.allSettled(
    collections.map((name) => {
      let pending = scope.loads.get(name);
      if (!pending) {
        pending = load(name);
        scope.loads.set(name, pending);
      }
      return pending;
    }),
  );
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
