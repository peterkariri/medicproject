import { TABLES, assertConfiguredInProduction, assertOk, supabase } from '../supabase';
import { setCollection, type Store } from './store';

/**
 * Loads the working set from Postgres.
 *
 * Server components and route handlers call this before reading anything. It
 * refetches on every request rather than caching, because on a serverless host
 * consecutive requests land on different instances — a cache would serve one
 * user's stale view to another. The dataset is small (tens of rows per table)
 * and every table is fetched in parallel, so this is a single round-trip of
 * latency, not twenty-five.
 *
 * Without Supabase credentials it returns immediately and the seeded in-memory
 * store stays in place.
 */

type Loader = { key: keyof Store; table: string; order?: string };

const LOADERS: Loader[] = [
  { key: 'institutions', table: TABLES.institutions },
  { key: 'people', table: TABLES.people },
  { key: 'mentorships', table: TABLES.mentorships },
  { key: 'meetings', table: TABLES.meetings, order: 'startsAt' },
  { key: 'workspaces', table: TABLES.workspaces },
  { key: 'goals', table: TABLES.goals },
  { key: 'milestones', table: TABLES.milestones },
  { key: 'competencies', table: TABLES.competencies },
  { key: 'researchProjects', table: TABLES.researchProjects },
  { key: 'publications', table: TABLES.publications },
  { key: 'grants', table: TABLES.grants },
  { key: 'conferences', table: TABLES.conferences },
  { key: 'notifications', table: TABLES.notifications, order: 'createdAt' },
  { key: 'insights', table: TABLES.insights },
  { key: 'networkConnections', table: TABLES.networkConnections },
  { key: 'networkEvents', table: TABLES.networkEvents },
  { key: 'archiveEntries', table: TABLES.archiveEntries },
  { key: 'supportArticles', table: TABLES.supportArticles },
  { key: 'interventions', table: TABLES.interventions, order: 'createdAt' },
  { key: 'approvedMatches', table: TABLES.approvedMatches, order: 'createdAt' },
  { key: 'messages', table: TABLES.messages, order: 'createdAt' },
  { key: 'campaigns', table: TABLES.campaigns, order: 'createdAt' },
  { key: 'tickets', table: TABLES.tickets, order: 'createdAt' },
  { key: 'calls', table: TABLES.calls, order: 'startedAt' },
];

export async function hydrate(): Promise<void> {
  const client = supabase;
  if (!client) {
    // Refuses to serve a production request from the in-memory store, where
    // every write would be silently lost on the next instance.
    assertConfiguredInProduction();
    return;
  }

  await Promise.all(
    LOADERS.map(async ({ key, table, order }) => {
      const query = client.from(table).select('*');
      const { data, error } = order ? await query.order(order) : await query;
      assertOk(table, error);
      setCollection(key, (data ?? []) as Store[typeof key]);
    }),
  );
}

/**
 * Timestamps come back from Postgres in full ISO form; the app compares them as
 * strings in a few places, so normalise on the way in.
 */
export const asIso = (value: string | Date) =>
  value instanceof Date ? value.toISOString() : new Date(value).toISOString();
