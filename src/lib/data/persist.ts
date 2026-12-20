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

  // Drop only the column the database says it lacks, one at a time. This used
  // to drop every optional column at once, so one missing column (say
  // `category`) also threw away the cohort year, and people uploaded into
  // 2027 were saved with no year and vanished from the 2027 view.
  const reduced = { ...row };
  const dropped: (keyof T)[] = [];
  for (;;) {
    const { error } = await supabase.from(table).insert(reduced);
    if (!error) break;
    const missing = /could not find the '(.+?)' column/i.exec(error.message)?.[1] as keyof T | undefined;
    const droppable =
      missing !== undefined && optional.includes(missing) && !dropped.includes(missing)
        ? missing
        : // PGRST204 without a column name: fall back to the next optional one present.
          isUnknownColumn(error.message)
          ? optional.find((k) => k in reduced && !dropped.includes(k))
          : undefined;
    if (droppable === undefined) assertOk(table, error);
    delete reduced[droppable!];
    dropped.push(droppable!);
  }

  if (dropped.length) {
    console.warn(
      `[persist] ${table}: saved without ${dropped.map(String).join(', ')} — the database has not been ` +
        'migrated for those columns yet. Apply supabase/migrations to keep the value.',
    );
  }
  return { inserted: true, dropped };
}

/** Insert that leaves an existing row with the same key untouched. */
export async function persistInsertIfAbsent<T extends object>(
  table: TableName,
  row: T,
  onConflict: string,
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from(table).upsert(row, { onConflict, ignoreDuplicates: true });
  assertOk(table, error);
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

/**
 * Update that tolerates columns the database has not been migrated for yet:
 * each unknown optional column is dropped (and logged) and the rest saved.
 */
export async function persistUpdateTolerant(
  table: TableName,
  match: Record<string, string>,
  patch: Record<string, unknown>,
  optional: string[],
): Promise<void> {
  if (!supabase) return;
  const reduced = { ...patch };
  for (;;) {
    if (Object.keys(reduced).length === 0) return;
    const { error } = await supabase.from(table).update(reduced).match(match);
    if (!error) return;
    const missing = /could not find the '(.+?)' column/i.exec(error.message)?.[1];
    if (!missing || !optional.includes(missing) || !(missing in reduced)) assertOk(table, error);
    console.warn(`[persist] ${table}: saved without ${missing} — apply supabase/migrations.`);
    delete reduced[missing!];
  }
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
