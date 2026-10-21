import { randomId } from './auth/crypto';
import { store } from './data/store';
import { isMissingTable } from './inquiries';
import { supabase, TABLES } from './supabase';
import type { SiteEvent, SiteEventKind } from './types';

/**
 * Anonymous, aggregate site analytics: which public pages are read, and what
 * the site assistant is asked about.
 *
 * Nothing identifies a visitor — no cookie, no IP, no user agent, no
 * question text — only what happened and when. Browsers that send Do Not
 * Track or Global Privacy Control are not counted at all (see PageViewBeacon).
 */

/** Records an event. Never throws, never slows the caller down for long. */
export async function recordEvent(kind: SiteEventKind, label: string): Promise<void> {
  const event: SiteEvent = {
    id: randomId('evt'),
    kind,
    label: label.slice(0, 160),
    createdAt: new Date().toISOString(),
  };
  try {
    if (!supabase) {
      store.siteEvents.push(event);
      // An in-memory log in development, not an archive.
      if (store.siteEvents.length > 5_000) store.siteEvents.splice(0, 1_000);
      return;
    }
    const { error } = await supabase.from(TABLES.siteEvents).insert(event);
    if (error && !isMissingTable(error)) console.warn('[site-events] not recorded:', error.message);
  } catch (error) {
    console.warn('[site-events] not recorded:', error);
  }
}

export type DailyCount = { kind: SiteEventKind; label: string; day: string; count: number };

/** Per-day totals for the last `days` days. `ready` is false until the migration has run. */
export async function dailyCounts(days = 30, now = new Date()): Promise<{ ready: boolean; rows: DailyCount[] }> {
  const since = new Date(now.getTime() - days * 86_400_000).toISOString().slice(0, 10);

  if (!supabase) {
    const totals = new Map<string, DailyCount>();
    for (const e of store.siteEvents) {
      const day = e.createdAt.slice(0, 10);
      if (day < since) continue;
      const key = `${e.kind}|${e.label}|${day}`;
      const row = totals.get(key) ?? { kind: e.kind, label: e.label, day, count: 0 };
      row.count++;
      totals.set(key, row);
    }
    return { ready: true, rows: [...totals.values()] };
  }

  const { data, error } = await supabase
    .from(TABLES.siteEventDaily)
    .select('kind, label, day, count')
    .gte('day', since)
    .limit(10_000);
  if (error) {
    if (!isMissingTable(error)) console.error('[site-events] could not read counts:', error.message);
    return { ready: !isMissingTable(error), rows: [] };
  }
  return { ready: true, rows: (data as DailyCount[] | null) ?? [] };
}

export interface SiteAnalytics {
  pageViews: number;
  /** Views per day, oldest first, every day present (zeros included). */
  viewsByDay: { date: string; value: number }[];
  topPages: { path: string; views: number }[];
  questions: number;
  unanswered: number;
  topTopics: { topic: string; count: number }[];
}

/** Turns daily rows into what the console shows. */
export function summarise(rows: DailyCount[], days = 30, now = new Date()): SiteAnalytics {
  const views = rows.filter((r) => r.kind === 'page_view');
  const asks = rows.filter((r) => r.kind === 'assistant' && r.label !== 'greeting' && r.label !== 'thanks');

  const perDay = new Map<string, number>();
  for (const r of views) perDay.set(r.day, (perDay.get(r.day) ?? 0) + r.count);
  const viewsByDay = Array.from({ length: days }, (_, i) => {
    const date = new Date(now.getTime() - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    return { date, value: perDay.get(date) ?? 0 };
  });

  const tally = (list: DailyCount[]) => {
    const t = new Map<string, number>();
    for (const r of list) t.set(r.label, (t.get(r.label) ?? 0) + r.count);
    return [...t.entries()].sort((a, b) => b[1] - a[1]);
  };

  const topics = tally(asks);
  return {
    pageViews: views.reduce((n, r) => n + r.count, 0),
    viewsByDay,
    topPages: tally(views).slice(0, 8).map(([path, n]) => ({ path, views: n })),
    questions: asks.reduce((n, r) => n + r.count, 0),
    unanswered: topics.find(([t]) => t === 'unanswered')?.[1] ?? 0,
    topTopics: topics.filter(([t]) => t !== 'unanswered').slice(0, 6).map(([topic, count]) => ({ topic, count })),
  };
}
