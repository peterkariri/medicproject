import { TABLES, assertConfiguredInProduction, assertOk, supabase } from '../supabase';
import { COHORT_COOKIE } from '../cohort-values';
import { loadOnce, setCohortViewChoice, setCollection, type Store } from './store';

/**
 * Loads the working set from Postgres.
 *
 * Server components and route handlers call this before reading anything. It
 * refetches on every request rather than caching, because on a serverless host
 * consecutive requests land on different instances — a cache would serve one
 * user's stale view to another.
 *
 * Two things make this affordable, and it is worth being precise about which
 * problem each one solves, because they are not the same problem:
 *
 *   1. Callers declare which collections they touch (`hydrate(SETS.messaging)`)
 *      instead of always pulling all twenty-four tables. This barely moves
 *      wall-clock latency — the queries run in parallel, so twelve tables cost
 *      about what three do. What it cuts is *database load*: a request that
 *      issues 3 queries instead of 24 is an eight-fold reduction in queries per
 *      second against Postgres, which is what actually falls over first when
 *      the user count grows.
 *   2. Every collection carries an explicit row cap. This is the real scaling
 *      fix. An unbounded `select *` returns a payload that grows with the size
 *      of the platform rather than with the request, so it is fine at fifty
 *      pairings and fatal at fifty thousand.
 *
 * Per-request wall-clock is dominated by the round trip to Postgres, not by
 * either of the above: measured from a laptop against a remote Supabase region,
 * one trivial query costs ~300ms and twelve parallel ones ~1.1s. Deploying the
 * app in the same region as the database is worth more than any query tuning
 * here.
 *
 * The remaining structural limit is documented at the bottom of this file.
 */

type Loader = {
  key: keyof Store;
  table: string;
  order?: string;
  /** Newest-first when ordering by a timestamp. */
  descending?: boolean;
  /** Hard row cap — no query may grow without bound as the platform does. */
  limit?: number;
};

/** Rows to fetch for the high-volume, append-only collections. */
const RECENT = 500;

const LOADERS: Partial<Record<keyof Store, Loader>> = {
  cohorts: { key: 'cohorts', table: TABLES.cohorts, order: 'createdAt', limit: 200 },
  institutions: { key: 'institutions', table: TABLES.institutions, limit: 1_000 },
  people: { key: 'people', table: TABLES.people, limit: 5_000 },
  mentorships: { key: 'mentorships', table: TABLES.mentorships, limit: 5_000 },
  meetings: { key: 'meetings', table: TABLES.meetings, order: 'startsAt', limit: RECENT },
  workspaces: { key: 'workspaces', table: TABLES.workspaces, limit: 2_000 },
  goals: { key: 'goals', table: TABLES.goals, limit: 2_000 },
  milestones: { key: 'milestones', table: TABLES.milestones, limit: 2_000 },
  competencies: { key: 'competencies', table: TABLES.competencies, limit: 2_000 },
  researchProjects: { key: 'researchProjects', table: TABLES.researchProjects, limit: 2_000 },
  publications: { key: 'publications', table: TABLES.publications, limit: 2_000 },
  grants: { key: 'grants', table: TABLES.grants, limit: 1_000 },
  conferences: { key: 'conferences', table: TABLES.conferences, limit: 1_000 },
  notifications: {
    key: 'notifications',
    table: TABLES.notifications,
    order: 'createdAt',
    descending: true,
    limit: 200,
  },
  insights: { key: 'insights', table: TABLES.insights, limit: 500 },
  networkConnections: { key: 'networkConnections', table: TABLES.networkConnections, limit: 2_000 },
  networkEvents: { key: 'networkEvents', table: TABLES.networkEvents, limit: 500 },
  archiveEntries: {
    key: 'archiveEntries',
    table: TABLES.archiveEntries,
    order: 'closedAt',
    descending: true,
    limit: RECENT,
  },
  supportArticles: { key: 'supportArticles', table: TABLES.supportArticles, limit: 500 },
  interventions: {
    key: 'interventions',
    table: TABLES.interventions,
    order: 'createdAt',
    descending: true,
    limit: RECENT,
  },
  approvedMatches: {
    key: 'approvedMatches',
    table: TABLES.approvedMatches,
    order: 'createdAt',
    descending: true,
    limit: RECENT,
  },
  messages: { key: 'messages', table: TABLES.messages, order: 'createdAt', limit: 2_000 },
  campaigns: {
    key: 'campaigns',
    table: TABLES.campaigns,
    order: 'createdAt',
    descending: true,
    limit: RECENT,
  },
  tickets: {
    key: 'tickets',
    table: TABLES.tickets,
    order: 'createdAt',
    descending: true,
    limit: RECENT,
  },
  calls: {
    key: 'calls',
    table: TABLES.calls,
    order: 'startedAt',
    descending: true,
    limit: RECENT,
  },
  lmsModules: { key: 'lmsModules', table: TABLES.lmsModules, order: 'position', limit: 5_000 },
  lmsResources: { key: 'lmsResources', table: TABLES.lmsResources, order: 'position', limit: 10_000 },
  lmsProgress: { key: 'lmsProgress', table: TABLES.lmsProgress, limit: 20_000 },
  broadcasts: { key: 'broadcasts', table: TABLES.broadcasts, order: 'createdAt', descending: true, limit: 500 },
};

export type Collection = keyof Store;

export const ALL_COLLECTIONS = Object.keys(LOADERS) as Collection[];

/**
 * Named sets, so a route asks for what it reads rather than for everything.
 *
 * Under-declaring is the one real hazard here: a missing collection reads as
 * empty rather than erroring. Sets are therefore kept coarse and shared, and
 * anything that renders a whole console uses `full`.
 */
export const SETS = {
  /** Identity resolution — the minimum any authenticated request needs. */
  session: ['people', 'institutions', 'cohorts'] as Collection[],

  /** A message thread or the threads list. */
  messaging: ['people', 'mentorships', 'messages', 'cohorts'] as Collection[],

  /** A pairing's workspace: notes, agenda, action items, sessions. */
  workspace: [
    'people',
    'mentorships',
    'workspaces',
    'meetings',
    'calls',
    'goals',
    'cohorts',
  ] as Collection[],

  /** Notification bell and its mark-read actions. */
  notifications: ['people', 'notifications'] as Collection[],

  /** Learning modules: who may see them, and the calls and meetings their stats count. */
  lms: [
    'people',
    'mentorships',
    'meetings',
    'calls',
    'cohorts',
    'lmsModules',
    'lmsResources',
    'lmsProgress',
  ] as Collection[],

  /** Broadcasts: who may receive them, and the pairings that decide a mentor's SYPs. */
  broadcasts: ['people', 'mentorships', 'cohorts', 'broadcasts'] as Collection[],

  /** Everything. Consoles that render cross-cutting dashboards use this. */
  full: ALL_COLLECTIONS,
} satisfies Record<string, Collection[]>;

/**
 * Fetches the requested collections in parallel.
 *
 * Defaults to `full` so an un-migrated caller keeps its old behaviour rather
 * than silently rendering empty lists.
 */
export async function hydrate(collections: Collection[] = ALL_COLLECTIONS): Promise<void> {
  await readCohortChoice();
  const client = supabase;
  if (!client) {
    // Refuses to serve a production request from the in-memory store, where
    // every write would be silently lost on the next instance.
    assertConfiguredInProduction();
    return;
  }

  // Each collection is fetched once per request, and every caller — including
  // one that didn't start the fetch — waits for it (see loadOnce).
  const results = await loadOnce(collections, async (name) => {
    const loader = LOADERS[name];
    if (!loader) return;

    const runQuery = async () => {
      let query = client.from(loader.table).select('*');
      if (loader.order) query = query.order(loader.order, { ascending: !loader.descending });
      if (loader.limit) query = query.limit(loader.limit);
      return query;
    };

    let { data, error } = await runQuery();
    if (error) {
      // A single flaky table shouldn't turn into missing data for the rest
      // of the session on a request that would otherwise have succeeded —
      // this is the fetch failing outright (DNS blip, connection reset),
      // not a bad query, so one immediate retry covers the common
      // transient case cheaply before falling through to the degraded or
      // total-failure handling below.
      ({ data, error } = await runQuery());
    }
    assertOk(loader.table, error);
    let rows = (data ?? []) as Store[typeof loader.key];
    // A person with no institution is stored as null; the app reads it as ''.
    if (loader.key === 'people') {
      rows = (rows as Store['people']).map((p) => (p.institutionId == null ? { ...p, institutionId: '' } : p)) as typeof rows;
    }
    setCollection(loader.key, rows);
  });

  // One flaky table read used to take the whole page down with a 500, because
  // a single rejected promise failed the entire `Promise.all`. A transient
  // error on, say, `conferences` should not blank a clinician's dashboard —
  // that collection keeps its seeded shape and the rest of the page renders.
  // A *total* failure is still an error: that means the database is gone, and
  // serving a confidently empty dashboard would be worse than failing loudly.
  const failures = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (failures.length === 0) return;

  if (failures.length === results.length) {
    // Nothing loaded at all: the database is unreachable, and rendering a
    // confidently empty dashboard would be worse than failing loudly.
    for (const failure of failures) {
      console.error('[hydrate] collection failed to load:', failure.reason);
    }
    throw new Error(
      `Could not load any data from the database: ${String(failures[0]?.reason ?? 'unknown error')}`,
    );
  }

  // A partial failure is degraded, not broken — the affected collection keeps
  // its seeded shape and the page still renders. `warn` rather than `error`
  // because the request succeeded.
  for (const failure of failures) {
    console.warn('[hydrate] collection failed to load, serving without it:', failure.reason);
  }
}

/**
 * Reads which cohort the viewer chose to look at (see `@/lib/cohorts`).
 * Outside a Next.js request — tests, scripts — there are no cookies, and the
 * current cohort applies.
 */
async function readCohortChoice() {
  try {
    const { cookies } = await import('next/headers');
    const value = (await cookies()).get(COHORT_COOKIE)?.value;
    setCohortViewChoice(value ? decodeURIComponent(value) : undefined);
  } catch {
    // Not in a request.
  }
}

/**
 * Timestamps come back from Postgres in full ISO form; the app compares them as
 * strings in a few places, so normalise on the way in.
 */
export const asIso = (value: string | Date) =>
  value instanceof Date ? value.toISOString() : new Date(value).toISOString();

/* -------------------------------------------------------------------------- */
/* Known limit                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * What this design still does not do, stated plainly.
 *
 * Reads are scoped by *table* and capped by row count, but they are not scoped
 * by *user*: a mentee's dashboard still loads up to 5,000 people rather than
 * the handful their own pairing touches. That is fine into the low tens of
 * thousands of accounts and it keeps `db.ts` synchronous, but it is a constant
 * per-request cost that grows with the platform rather than with the request.
 *
 * Reaching a hundred thousand active users means pushing the filters into the
 * query — `.eq('menteeId', me)` and friends — which makes the `db.ts` accessors
 * async and is a change of a different size. The row caps above are what stop
 * that day arriving as an outage instead of a planned refactor.
 */
