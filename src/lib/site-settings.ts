import {
  DEFAULT_SETTINGS,
  applySettings,
  currentSettings,
  type ApplicationForms,
  type Calendar,
  type FormLink,
  type Meeting,
  type SiteSettings,
} from './calendar';
import { assertOk, supabase, TABLES } from './supabase';

/**
 * The admin's edits to the cohort calendar and application forms, stored in
 * `site_settings` and applied over the defaults in `./calendar`.
 *
 * Loaded into a process-wide copy, refreshed at most every 30 seconds: these
 * are the same for every visitor, so one copy per server is right, and a
 * save on this server applies at once.
 */

const TTL_MS = 30_000;
// Shared across the server's module copies for the same reason as the settings themselves (see ./calendar).
const state = ((globalThis as unknown as { __ghmpSettingsLoad?: { at: number; inflight: Promise<SiteSettings> | null } })
  .__ghmpSettingsLoad ??= { at: 0, inflight: null });

/** Whether the database has the `site_settings` table, so the admin's saves will stick. */
export async function siteSettingsReady(): Promise<boolean> {
  if (!supabase) return true;
  const { error } = await supabase.from(TABLES.siteSettings).select('key').limit(1);
  return !error;
}

/** Brings the current settings up to date. Never throws: on failure the last good copy stays. */
export async function loadSiteSettings(): Promise<SiteSettings> {
  if (!supabase || Date.now() - state.at < TTL_MS) return currentSettings();
  state.inflight ??= (async () => {
    try {
      const { data, error } = await supabase!.from(TABLES.siteSettings).select('key, value');
      if (error) throw new Error(error.message);
      const rows = new Map((data ?? []).map((r: { key: string; value: unknown }) => [r.key, r.value]));
      const calendar = parseCalendar(rows.get('calendar'));
      const forms = parseForms(rows.get('forms'));
      applySettings({
        calendar: calendar.ok ? calendar.value : DEFAULT_SETTINGS.calendar,
        forms: forms.ok ? forms.value : DEFAULT_SETTINGS.forms,
      });
    } catch (err) {
      // Most likely the migration isn't applied yet: keep serving what we have.
      console.warn('[site-settings] could not load, using the last good copy:', (err as Error).message);
    } finally {
      state.at = Date.now();
      state.inflight = null;
    }
    return currentSettings();
  })();
  return state.inflight;
}

/** Saves one part of the settings, after checking it. Returns the error to show the admin, if any. */
export async function saveSiteSettings(
  part: 'calendar' | 'forms',
  raw: unknown,
  updatedBy: string,
): Promise<{ ok: true; settings: SiteSettings } | { ok: false; error: string }> {
  const parsed = part === 'calendar' ? parseCalendar(raw) : parseForms(raw);
  if (!parsed.ok) return parsed;

  if (supabase) {
    const { error } = await supabase
      .from(TABLES.siteSettings)
      .upsert({ key: part, value: parsed.value, updatedAt: new Date().toISOString(), updatedBy });
    assertOk(TABLES.siteSettings, error);
  }
  applySettings({ ...currentSettings(), [part]: parsed.value });
  state.at = Date.now();
  return { ok: true, settings: currentSettings() };
}

/** Puts one part back to the built-in defaults. */
export async function resetSiteSettings(part: 'calendar' | 'forms', updatedBy: string) {
  return saveSiteSettings(part, DEFAULT_SETTINGS[part], updatedBy);
}

/* -------------------------------------------------------------------------- */
/* Validation                                                                  */
/* -------------------------------------------------------------------------- */

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const isDate = (v: unknown): v is string =>
  typeof v === 'string' && ISO_DATE.test(v) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);

function text(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim().replace(/\s+/g, ' ');
  return t && t.length <= max ? t : null;
}

function dates(v: unknown, what: string, max: number): Parsed<Meeting[]> {
  if (!Array.isArray(v)) return { ok: false, error: `${what}: expected a list.` };
  if (v.length > max) return { ok: false, error: `${what}: at most ${max} dates.` };
  const out: Meeting[] = [];
  for (const [i, row] of v.entries()) {
    const r = row as { date?: unknown; note?: unknown };
    if (!isDate(r?.date)) return { ok: false, error: `${what}, row ${i + 1}: pick a valid date.` };
    const note = typeof r.note === 'string' ? r.note.trim().slice(0, 120) : '';
    out.push(note ? { date: r.date, note } : { date: r.date });
  }
  out.sort((a, b) => a.date.localeCompare(b.date));
  return { ok: true, value: out };
}

export function parseCalendar(raw: unknown): Parsed<Calendar> {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'No calendar was sent.' };
  const c = raw as Record<string, unknown>;

  const label = text(c.label, 40);
  if (!label) return { ok: false, error: 'Give the cohort a name, e.g. 2026–27.' };
  const matchingMonth = text(c.matchingMonth, 40);
  if (!matchingMonth) return { ok: false, error: 'Say when selection and matching happen, e.g. November 2026.' };
  const meetingTime = text(c.meetingTime, 30);
  if (!meetingTime) return { ok: false, error: 'Give the meeting time, e.g. 14:00.' };
  const meetingRule = typeof c.meetingRule === 'string' ? c.meetingRule.trim().slice(0, 400) : '';

  const named: [keyof Calendar, string][] = [
    ['mentorCallOpens', 'Mentor applications open'],
    ['menteeCallOpens', 'SYP applications open'],
    ['selectionEnds', 'Selection complete'],
    ['starts', 'Launch of the mentorship'],
    ['ends', 'Closure of the mentorship'],
  ];
  for (const [key, name] of named) {
    if (!isDate(c[key])) return { ok: false, error: `${name}: pick a valid date.` };
  }
  const d = (k: keyof Calendar) => c[k] as string;
  // In the order a year runs, so the homepage's "where the year is" stays coherent.
  for (let i = 1; i < named.length; i++) {
    if (d(named[i]![0]) < d(named[i - 1]![0])) {
      return { ok: false, error: `${named[i]![1]} can't be before ${named[i - 1]![1].toLowerCase()}.` };
    }
  }
  if (d('ends') === d('starts')) return { ok: false, error: 'The closure has to come after the launch.' };

  const meetings = dates(c.meetings, 'Programme meetings', 24);
  if (!meetings.ok) return meetings;
  const keyDates = dates(c.keyDates ?? [], 'Other dates', 30);
  if (!keyDates.ok) return keyDates;

  return {
    ok: true,
    value: {
      label,
      mentorCallOpens: d('mentorCallOpens'),
      menteeCallOpens: d('menteeCallOpens'),
      matchingMonth,
      selectionEnds: d('selectionEnds'),
      starts: d('starts'),
      ends: d('ends'),
      meetingTime,
      meetingRule,
      meetings: meetings.value,
      keyDates: keyDates.value,
    },
  };
}

function link(v: unknown, where: string): Parsed<FormLink> {
  const r = (v ?? {}) as { label?: unknown; href?: unknown };
  const label = text(r.label, 80);
  if (!label) return { ok: false, error: `${where}: give the link a name.` };
  let url: URL;
  try {
    url = new URL(String(r.href ?? '').trim());
  } catch {
    return { ok: false, error: `${where}: that isn't a web address.` };
  }
  // Only https: these links are shown to every visitor.
  if (url.protocol !== 'https:') return { ok: false, error: `${where}: the address must start with https://` };
  return { ok: true, value: { label, href: url.toString() } };
}

export function parseForms(raw: unknown): Parsed<ApplicationForms> {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'No form links were sent.' };
  const f = raw as Record<string, Record<string, unknown> | undefined>;
  const out = {} as ApplicationForms;
  for (const [track, name] of [
    ['general', 'General programme'],
    ['wmw', 'Women Mentoring Women'],
  ] as const) {
    const t = f[track] ?? {};
    const title = text(t.title, 60);
    if (!title) return { ok: false, error: `${name}: give the programme a title.` };
    const mentor = link(t.mentor, `${name} mentor form`);
    if (!mentor.ok) return mentor;
    const mentee = link(t.mentee, `${name} SYP form`);
    if (!mentee.ok) return mentee;
    out[track] = { title, mentor: mentor.value, mentee: mentee.value };
  }
  return { ok: true, value: out };
}
