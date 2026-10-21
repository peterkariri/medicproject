import { randomId } from './auth/crypto';
import { store } from './data/store';
import { supabase, TABLES } from './supabase';
import type { Inquiry, InquiryStatus } from './types';

/**
 * Messages from the public contact form.
 *
 * Each one is kept here before anything else happens, so the admin console
 * can show it whether or not the notification email goes out. The form used
 * to exist only as that email: when sending failed, the message was gone.
 *
 * Like posts and invites, `hydrate()` never touches this table; the console
 * reads it directly. In local development and tests it lives in memory.
 */

/**
 * True when an error means the table doesn't exist yet — the migration
 * (supabase/migrations/20261021120000_add_inquiries_and_site_events.sql)
 * hasn't been run. Callers degrade instead of failing.
 */
export function isMissingTable(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || /does not exist|schema cache/i.test(error.message ?? '');
}

export async function saveInquiry(input: {
  name: string;
  email: string;
  message: string;
}): Promise<{ saved: boolean; inquiry: Inquiry }> {
  const inquiry: Inquiry = {
    id: randomId('inq'),
    ...input,
    status: 'new',
    emailed: false,
    createdAt: new Date().toISOString(),
  };
  if (!supabase) {
    store.inquiries.unshift(inquiry);
    return { saved: true, inquiry };
  }
  const { error } = await supabase.from(TABLES.inquiries).insert(inquiry);
  if (error) {
    console.error(`[inquiries] message not saved${isMissingTable(error) ? ' (table missing — run the migration)' : ''}:`, error.message);
    return { saved: false, inquiry };
  }
  return { saved: true, inquiry };
}

/** Records that the notification email for a saved message went out. */
export async function markEmailed(id: string): Promise<void> {
  const local = store.inquiries.find((i) => i.id === id);
  if (local) local.emailed = true;
  if (!supabase) return;
  await supabase.from(TABLES.inquiries).update({ emailed: true }).eq('id', id);
}

/**
 * The newest messages first. `ready` is false while the table doesn't exist,
 * so the console can say "run the migration" rather than show an empty inbox
 * that looks like silence.
 */
export async function listInquiries(limit = 100): Promise<{ ready: boolean; rows: Inquiry[] }> {
  if (!supabase) return { ready: true, rows: store.inquiries.slice(0, limit) };
  const { data, error } = await supabase
    .from(TABLES.inquiries)
    .select('*')
    .order('createdAt', { ascending: false })
    .limit(limit);
  if (error) {
    if (!isMissingTable(error)) console.error('[inquiries] could not list:', error.message);
    return { ready: !isMissingTable(error), rows: [] };
  }
  return { ready: true, rows: (data as Inquiry[] | null) ?? [] };
}

export async function setInquiryStatus(id: string, status: InquiryStatus): Promise<Inquiry | null> {
  if (!supabase) {
    const local = store.inquiries.find((i) => i.id === id);
    if (!local) return null;
    local.status = status;
    return local;
  }
  const { data, error } = await supabase
    .from(TABLES.inquiries)
    .update({ status })
    .eq('id', id)
    .select()
    .maybeSingle();
  if (error) throw new Error(`inquiries: ${error.message}`);
  return (data as Inquiry | null) ?? null;
}
