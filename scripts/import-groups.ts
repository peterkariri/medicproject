/* eslint-disable no-console */
import { readFileSync } from 'node:fs';

/**
 * Loads a matched-groups workbook (one mentor and their SYPs per group) into
 * the database in .env.local — the same code as Admin → year → "matched
 * groups", for when the site itself isn't deployed yet.
 *
 *   npx tsx scripts/import-groups.ts --file groups.xlsx --cohort 2027 --category wmw           # dry run
 *   npx tsx scripts/import-groups.ts --file groups.xlsx --cohort 2027 --category wmw --apply   # writes
 *
 * Sends no email. Letters go out from the admin page's Send letters step.
 */

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
};

async function main() {
  const { config } = await import('dotenv');
  config({ path: '.env.local' });

  const file = arg('file');
  const cohortLabel = arg('cohort');
  const categoryArg = arg('category') ?? 'wmw';
  const apply = process.argv.includes('--apply');
  if (!file || !cohortLabel) {
    console.error('Usage: npx tsx scripts/import-groups.ts --file <xlsx> --cohort <year> [--category wmw|general] [--apply]');
    process.exit(1);
  }

  // Imported after the environment is loaded: the database client reads it once.
  const { default: readXlsxFile } = await import('read-excel-file/node');
  const { runWithStore, store } = await import('../src/lib/data/store');
  const { hydrate } = await import('../src/lib/data/hydrate');
  const { supabase } = await import('../src/lib/supabase');
  const { parseCategory } = await import('../src/lib/categories');
  const { groupRows, importGroups, parseGroupRows, programmeOf } = await import('../src/lib/data/import-groups');
  const { getUsers } = await import('../src/lib/auth/store');

  if (!supabase) {
    console.error('No database configured in .env.local.');
    process.exit(1);
  }
  const category = parseCategory(categoryArg);
  if (!category) throw new Error('--category must be wmw or general');

  const sheets = (await readXlsxFile(readFileSync(file))) as unknown as { sheet: string; data: unknown[][] }[];
  const header = (d: unknown[][]) => (d[0] ?? []).map((h) => String(h ?? '').trim().toLowerCase());
  const sheet = sheets.find((s) => header(s.data).includes('group') && header(s.data).includes('role'));
  if (!sheet) throw new Error('No sheet with Group and Role columns.');
  const head = (sheet.data[0] ?? []).map((h) => String(h ?? '').trim());
  const records = sheet.data
    .slice(1)
    .filter((r) => r.some((v) => v !== null && String(v).trim() !== ''))
    .map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));

  await runWithStore(async () => {
    await hydrate();
    const cohort = store.cohorts.find((c) => c.label.toLowerCase() === cohortLabel.toLowerCase());
    if (!cohort) throw new Error(`No mentorship year "${cohortLabel}" in the database.`);

    const parsed = parseGroupRows(records);
    if (parsed.missing.length) throw new Error(`Missing columns: ${parsed.missing.join(', ')}`);
    const { groups, errors } = groupRows(parsed.rows);

    const programmeId = programmeOf(groups, null);
    if (!programmeId) throw new Error("The sheet's mentors are in more than one programme, or none.");
    const users = await getUsers();
    const admin = users.find((u) => u.role === 'admin');
    const withLogin = new Set(users.map((u) => u.personId).filter((id): id is string => !!id));
    if (!admin) throw new Error('No admin account to record as the one who loaded the pairs.');

    console.log(`${apply ? 'LOADING' : 'DRY RUN'}: ${groups.length} groups into ${category} ${cohort.label} (programme ${programmeId}, active year ${store.cohorts.find((c) => c.active)?.label ?? 'none'})`);
    const summary = await importGroups(groups, { programmeId, cohort: cohort.label, category, decidedBy: admin.personId, withLogin }, apply);
    const rowErrors = [...parsed.errors, ...errors];
    console.log(
      JSON.stringify(
        {
          groups: summary.groups,
          mentors: summary.mentors,
          mentees: summary.mentees,
          paired: summary.paired,
          alreadyPaired: summary.alreadyPaired,
          moved: summary.moved,
          capacityRaised: summary.capacityRaised,
          pfs: summary.pfs,
          conflicts: summary.conflicts,
          failed: summary.failed,
          programmeFixed: summary.programmeFixed,
          duplicates: summary.duplicates,
          rowErrors,
        },
        null,
        2,
      ),
    );
  });
}

main()
  // The database client keeps a connection open; the work is done.
  .then(() => process.exit(0))
  .catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
