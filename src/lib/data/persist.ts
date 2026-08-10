import { assertOk, isSupabaseConfigured, supabase, type TableName } from '../supabase';

/**
 * Write-through persistence.
 *
 * Every mutation updates the in-memory working set *and* Postgres. When no
 * credentials are configured these calls are no-ops, so the app behaves exactly
 * as it did before Supabase existed.
 */

export async function persistInsert<T extends object>(table: TableName, row: T): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from(table).insert(row);
  assertOk(table, error);
}

/** PostgREST's wording when a payload names a column the table does not have. */
const isUnknownColumn = (message: string) =>
  /could not find the '(.+)' column/i.test(message) || message.includes('PGRST204');

/**
 * Insert that tolerates a column the database has not been migrated to yet.
 *
 * Supabase applies migrations from a git push and Netlify deploys the code from
 * the same push, so there is a window where new code meets the old schema —
 * and PostgREST rejects the entire insert over one unrecognised key. Rather
 * than 500, the row is retried without the optional fields and the caller is
 * told what was dropped. Once the migration lands the first attempt succeeds
 * and this path stops being reached.
 */
export async function persistInsertTolerant<T extends object>(
  table: TableName,
  row: T,
  optional: (keyof T)[],
): Promise<{ inserted: true; dropped: (keyof T)[] }> {
  if (!supabase) return { inserted: true, dropped: [] };

  const { error } = await supabase.from(table).insert(row);
  if (!error) return { inserted: true, dropped: [] };

  if (!isUnknownColumn(error.message) || optional.length === 0) {
    assertOk(table, error);
  }

  const reduced = { ...row };
  optional.forEach((key) => delete reduced[key]);

  const retry = await supabase.from(table).insert(reduced);
  assertOk(table, retry.error);

  console.warn(
    `[persist] ${table}: dropped ${optional.map(String).join(', ')} — the database has not been ` +
      'migrated for those columns yet. Apply supabase/migrations to keep the value.',
  );
  return { inserted: true, dropped: optional };
}

export async function persistUpsert<T extends object>(table: TableName, row: T): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from(table).upsert(row);
  assertOk(table, error);
}

export async function persistUpdate(
  table: TableName,
  match: Record<string, string>,
  patch: Record<string, unknown>,
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from(table).update(patch).match(match);
  assertOk(table, error);
}

export async function persistDelete(
  table: TableName,
  match: Record<string, string>,
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from(table).delete().match(match);
  assertOk(table, error);
}

/** Applies the same patch to several rows, e.g. marking notifications read. */
export async function persistUpdateMany(
  table: TableName,
  ids: string[],
  patch: Record<string, unknown>,
  column = 'id',
): Promise<void> {
  if (!supabase || ids.length === 0) return;
  const { error } = await supabase.from(table).update(patch).in(column, ids);
  assertOk(table, error);
}

export { isSupabaseConfigured };
