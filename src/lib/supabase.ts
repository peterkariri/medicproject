import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Server-side Supabase client.
 *
 * Only ever used from server components, route handlers and scripts: it holds
 * the service-role key, which bypasses row-level security. Authorization is
 * enforced before any query is issued (see `src/lib/auth/policy.ts`), so the
 * database trusts this process and nothing else — the anon key is not used and
 * RLS denies it everything.
 *
 * With no credentials configured the app falls back to the in-memory store, so
 * it still runs (and the test suite still passes) without a database.
 */

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;

// Supabase renamed its keys: `service_role` became the "secret" key
// (`sb_secret_…`). Accept either so the app works on old and new projects.
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;

let client: SupabaseClient | null = null;

if (url && serviceKey) {
  client = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { 'x-application-name': 'ghmp-career-intelligence' } },
  });
}

/**
 * Serving a production deployment from the in-memory store would silently lose
 * every write, so that is refused — but the check belongs at request time, not
 * here: `next build` runs with NODE_ENV=production and must not need a database
 * to compile the app.
 */
export function assertConfiguredInProduction() {
  // NEXT_PHASE is set while `next build` renders pages; a build must not need
  // a live database.
  if (process.env.NEXT_PHASE === 'phase-production-build') return;

  if (!client && process.env.NODE_ENV === 'production') {
    throw new Error(
      'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in production. ' +
        'Add them to the hosting environment, then redeploy.',
    );
  }
}

export const supabase = client;

export const isSupabaseConfigured = () => client !== null;

/** Table names, kept in one place so a typo cannot reach a query. */
export const TABLES = {
  institutions: 'institutions',
  people: 'people',
  mentorships: 'mentorships',
  meetings: 'meetings',
  workspaces: 'workspaces',
  goals: 'goals',
  messages: 'messages',
  calls: 'calls',
  interventions: 'interventions',
  approvedMatches: 'approved_matches',
  milestones: 'milestones',
  competencies: 'competencies',
  researchProjects: 'research_projects',
  publications: 'publications',
  grants: 'grants',
  conferences: 'conferences',
  notifications: 'notifications',
  insights: 'insights',
  networkConnections: 'network_connections',
  networkEvents: 'network_events',
  archiveEntries: 'archive_entries',
  supportArticles: 'support_articles',
  tickets: 'tickets',
  campaigns: 'campaigns',
  users: 'users',
  sessions: 'sessions',
  challenges: 'challenges',
  invites: 'invites',
  applications: 'applications',
  posts: 'posts',
  inquiries: 'inquiries',
  siteEvents: 'site_events',
  siteEventDaily: 'site_event_daily',
  cohorts: 'cohorts',
  siteSettings: 'site_settings',
  mailLog: 'mail_log',
  lmsModules: 'lms_modules',
  lmsResources: 'lms_resources',
  lmsProgress: 'lms_progress',
  broadcasts: 'broadcasts',
} as const;

/** Private storage bucket for learning-module PDFs. */
export const LMS_BUCKET = 'lms-files';

export type TableName = (typeof TABLES)[keyof typeof TABLES];

/** Throws with the table name attached — Supabase errors alone are opaque. */
export function assertOk(table: string, error: { message: string } | null) {
  if (error) throw new Error(`Supabase ${table}: ${error.message}`);
}
