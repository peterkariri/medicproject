/* eslint-disable no-console */
import { createClient } from '@supabase/supabase-js';

/**
 * Loads the seeded demo programme into Supabase.
 *
 *   npm run db:seed          insert, failing if rows already exist
 *   npm run db:seed -- --reset   wipe every table first
 *
 * Reads SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY from .env.local.
 */

// Imported lazily so this file can load the env before the modules read it.
async function main() {
  const { config } = await import('dotenv');
  config({ path: '.env.local' });

  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  // `service_role` is the older name for what Supabase now calls the secret key.
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;

  if (!url || !key) {
    console.error(
      'Missing credentials. Add SUPABASE_URL and SUPABASE_SECRET_KEY (or ' +
        'SUPABASE_SERVICE_ROLE_KEY) to .env.local first.',
    );
    process.exit(1);
  }

  const client = createClient(url, key, { auth: { persistSession: false } });
  const data = await import('../src/lib/seed');
  const { demoUsers } = await import('../src/lib/auth/store');

  const reset = process.argv.includes('--reset');

  // Child rows first so foreign keys never block a delete.
  const ORDER: { table: string; rows: unknown[] }[] = [
    { table: 'institutions', rows: data.institutions },
    { table: 'people', rows: [...data.people, ...data.generatedPeople] },
    { table: 'mentorships', rows: [...data.mentorships, ...data.generatedMentorships] },
    { table: 'meetings', rows: data.meetings },
    { table: 'workspaces', rows: data.workspaces },
    { table: 'goals', rows: data.goals },
    { table: 'messages', rows: data.messages },
    { table: 'milestones', rows: data.milestones },
    { table: 'competencies', rows: data.competencies },
    { table: 'research_projects', rows: data.researchProjects },
    { table: 'publications', rows: data.publications },
    { table: 'grants', rows: data.grants },
    { table: 'conferences', rows: data.conferences },
    { table: 'notifications', rows: data.notifications },
    { table: 'insights', rows: data.insights },
    { table: 'network_connections', rows: data.networkConnections },
    { table: 'network_events', rows: data.networkEvents },
    { table: 'archive_entries', rows: data.archiveEntries },
    { table: 'support_articles', rows: data.supportArticles },
    { table: 'users', rows: demoUsers() },
  ];

  if (reset) {
    console.log('Clearing existing rows…');
    const wipeOrder = [
      'sessions', 'challenges', 'users',
      'calls', 'tickets', 'campaigns', 'messages',
      'approved_matches', 'interventions',
      'support_articles', 'archive_entries', 'network_events', 'network_connections',
      'insights', 'notifications',
      'conferences', 'grants', 'publications', 'research_projects',
      'competencies', 'milestones', 'goals',
      'workspaces', 'meetings', 'mentorships', 'people', 'institutions',
    ];
    for (const table of wipeOrder) {
      const { error } = await client.from(table).delete().neq('id', '__none__');
      // workspaces is keyed by mentorshipId, not id.
      if (error && table === 'workspaces') {
        await client.from(table).delete().neq('mentorshipId', '__none__');
      } else if (error) {
        console.error(`  ! ${table}: ${error.message}`);
      }
    }
  }

  for (const { table, rows } of ORDER) {
    if (rows.length === 0) continue;
    const { error } = await client.from(table).upsert(rows as never[]);
    if (error) {
      console.error(`✗ ${table}: ${error.message}`);
      process.exit(1);
    }
    console.log(`✓ ${table.padEnd(20)} ${rows.length} rows`);
  }

  console.log('\nDone. Demo accounts use the password GhmpDemo!2025');
}

void main();
