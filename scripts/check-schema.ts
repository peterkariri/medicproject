/* eslint-disable no-console */
import { readFileSync } from 'node:fs';

/**
 * Compares the seed data against supabase/schema.sql.
 *
 * Every key the app writes must exist as a column, or the insert fails at
 * runtime with an opaque PostgREST error. This catches that drift without
 * needing a database — run it after editing either the schema or the types.
 *
 *   npm run db:check
 */

interface TableDef {
  columns: Set<string>;
}

function parseSchema(sql: string): Map<string, TableDef> {
  const tables = new Map<string, TableDef>();
  const createRe = /create table (\w+) \(([\s\S]*?)\n\);/g;

  for (const match of sql.matchAll(createRe)) {
    const [, name, body] = match;
    const columns = new Set<string>();

    for (const rawLine of body!.split('\n')) {
      const line = rawLine.trim();
      if (!line || line.startsWith('--') || /^(primary|unique|check|constraint|foreign)/i.test(line)) {
        continue;
      }
      const col = line.match(/^"([^"]+)"|^(\w+)/);
      const nameFound = col?.[1] ?? col?.[2];
      if (nameFound) columns.add(nameFound);
    }
    tables.set(name!, { columns });
  }
  return tables;
}

async function main() {
  const schema = parseSchema(readFileSync('supabase/schema.sql', 'utf8'));
  const seed = await import('../src/lib/seed');

  const fixtures: { table: string; rows: readonly unknown[] }[] = [
    { table: 'institutions', rows: seed.institutions },
    { table: 'people', rows: [...seed.people, ...seed.generatedPeople] },
    { table: 'mentorships', rows: [...seed.mentorships, ...seed.generatedMentorships] },
    { table: 'meetings', rows: seed.meetings },
    { table: 'workspaces', rows: seed.workspaces },
    { table: 'goals', rows: seed.goals },
    { table: 'messages', rows: seed.messages },
    { table: 'milestones', rows: seed.milestones },
    { table: 'competencies', rows: seed.competencies },
    { table: 'research_projects', rows: seed.researchProjects },
    { table: 'publications', rows: seed.publications },
    { table: 'grants', rows: seed.grants },
    { table: 'conferences', rows: seed.conferences },
    { table: 'notifications', rows: seed.notifications },
    { table: 'insights', rows: seed.insights },
    { table: 'network_connections', rows: seed.networkConnections },
    { table: 'network_events', rows: seed.networkEvents },
    { table: 'archive_entries', rows: seed.archiveEntries },
    { table: 'support_articles', rows: seed.supportArticles },
    {
      // A literal rather than a seeded account: there are no demo users any
      // more, but the users table still needs its columns checked.
      table: 'users',
      rows: [
        {
          id: '', email: '', name: '', role: 'admin', personId: '', passwordHash: '',
          status: 'active', twoFactorEnabled: false, emailVerified: true,
          createdAt: '', lastLoginAt: null, failedLogins: 0,
        },
      ],
    },

    // Written only at runtime, so there is no seed row to inspect — these
    // literals mirror the interfaces in src/lib/types.ts and auth/store.ts.
    { table: 'interventions', rows: [{ id: '', mentorshipId: '', note: '', createdAt: '' }] },
    {
      table: 'approved_matches',
      rows: [{ id: '', menteeId: '', mentorId: '', score: 0, createdAt: '' }],
    },
    {
      table: 'calls',
      rows: [
        {
          id: '',
          mentorshipId: '',
          startedBy: '',
          startedAt: '',
          endedAt: null,
          durationMin: null,
          meetingId: null,
        },
      ],
    },
    {
      table: 'campaigns',
      rows: [
        {
          id: '',
          title: '',
          specialty: '',
          target: 0,
          note: '',
          createdBy: '',
          createdAt: '',
          status: '',
        },
      ],
    },
    {
      table: 'tickets',
      rows: [
        { id: '', personId: '', category: '', subject: '', body: '', createdAt: '', status: '' },
      ],
    },
    {
      table: 'sessions',
      rows: [{ id: '', userId: '', createdAt: '', expiresAt: 0, userAgent: null, viewAs: null }],
    },
    {
      table: 'challenges',
      rows: [
        {
          id: '',
          userId: '',
          email: '',
          purpose: '',
          codeHash: '',
          expiresAt: 0,
          sentAt: 0,
          attempts: 0,
          consumed: false,
        },
      ],
    },
  ];

  let problems = 0;

  for (const { table, rows } of fixtures) {
    const def = schema.get(table);
    if (!def) {
      console.error(`✗ ${table}: no such table in schema.sql`);
      problems += 1;
      continue;
    }

    // Union of keys across every row — optional fields appear on some rows only.
    const keys = new Set<string>();
    rows.forEach((row) => Object.keys(row as object).forEach((k) => keys.add(k)));

    const missing = [...keys].filter((k) => !def.columns.has(k));
    if (missing.length) {
      console.error(`✗ ${table}: columns missing from schema → ${missing.join(', ')}`);
      problems += 1;
    } else {
      console.log(`✓ ${table.padEnd(20)} ${keys.size} fields, ${rows.length} rows`);
    }
  }

  if (problems) {
    console.error(`\n${problems} table(s) out of sync with supabase/schema.sql`);
    process.exit(1);
  }
  console.log('\nSchema matches the seed data.');
}

void main();
