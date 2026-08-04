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
