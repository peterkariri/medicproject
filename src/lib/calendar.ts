/**
 * The cohort calendar and the application forms — editable by the admin.
 *
 * The values below are the defaults: the 2026–27 calendar from the programme
 * committee's timeline and meeting schedule. An admin can change any of them
 * from the admin console; those changes are stored in the database
 * (`site_settings`) and loaded over these by `@/lib/site-settings`.
 *
 * This module is client-safe. `COHORT` and `APPLICATION_FORMS` read whatever
 * is current: on the server, what `loadSiteSettings()` last loaded; in the
 * browser, what the root layout handed `SiteSettingsProvider`. So every page
 * keeps reading `COHORT.starts` exactly as before.
 */

export interface Meeting {
  /** YYYY-MM-DD */
  date: string;
  /** e.g. "Launch of the mentorship". Empty for an ordinary meeting. */
  note?: string;
}

export interface Calendar {
  /** The cohort's name, e.g. "2026–27". */
  label: string;
  mentorCallOpens: string;
  menteeCallOpens: string;
  /** Free text, e.g. "November 2026". */
  matchingMonth: string;
  /** Selection is done by this date. */
  selectionEnds: string;
  /** Launch of the mentorship. */
  starts: string;
  /** Closure of the mentorship. */
  ends: string;
  /** e.g. "14:00". */
  meetingTime: string;
  /** One sentence describing when the meetings are, shown above the dates. */
  meetingRule: string;
  meetings: Meeting[];
  /** The programme's other dates — letters, mixers, surveys, modules. `note` is what happens. */
  keyDates: Meeting[];
}

export interface FormLink {
  label: string;
  href: string;
}

export interface ApplicationForms {
  general: { title: string; mentor: FormLink; mentee: FormLink };
  wmw: { title: string; mentor: FormLink; mentee: FormLink };
}

export interface SiteSettings {
  calendar: Calendar;
  forms: ApplicationForms;
}

export const DEFAULT_CALENDAR: Calendar = {
  label: '2026–27',
  mentorCallOpens: '2026-09-30',
  menteeCallOpens: '2026-10-31',
  matchingMonth: 'November 2026',
  selectionEnds: '2026-12-01',
  starts: '2026-12-27',
  ends: '2027-06-27',
  meetingTime: '14:00',
  meetingRule:
    'Programme meetings are held on the last Sunday of each month, from November 2026 to the closure in June 2027. March moves to the 21st for the Easter break.',
  meetings: [
    { date: '2026-11-29' },
    { date: '2026-12-27', note: 'Launch of the mentorship' },
    { date: '2027-01-31' },
    { date: '2027-02-28' },
    { date: '2027-03-21', note: 'Moved earlier for the Easter break' },
    // The slide says 26 April, a Monday; the last Sunday of April 2027 is the 25th.
    { date: '2027-04-25' },
    { date: '2027-05-30' },
    { date: '2027-06-27', note: 'Closure of the mentorship' },
  ],
  keyDates: [
    { date: '2026-12-15', note: 'Acceptance letters and commitment agreements' },
    { date: '2026-12-28', note: 'Mentor orientation mixer' },
    { date: '2026-12-29', note: 'SYP orientation mixer' },
    { date: '2027-01-15', note: 'Pre-programme survey' },
    { date: '2027-02-02', note: 'Learning module' },
    { date: '2027-03-02', note: 'Learning module' },
    { date: '2027-04-02', note: 'Learning module' },
    { date: '2027-05-02', note: 'Learning module' },
    { date: '2027-06-01', note: 'Post-programme survey' },
  ],
};

export const DEFAULT_FORMS: ApplicationForms = {
  general: {
    title: 'General programme',
    mentor: {
      label: 'GHMe mentor application',
      href: 'https://docs.google.com/forms/d/e/1FAIpQLSe3W2bL3ULVLENKyw3v8YGU4Z-8qN7VcNGV1TnZ_DERz9QCrQ/viewform',
    },
    mentee: {
      label: 'GHMe SYP (mentee) application',
      href: 'https://docs.google.com/forms/d/e/1FAIpQLScisUaAoWMB0iepLjcxKTqWOFKzhsfa2QpeZZ8hLDIBvlsxYw/viewform',
    },
  },
  wmw: {
    title: 'Women Mentoring Women',
    mentor: {
      label: 'WMW mentor application',
      href: 'https://docs.google.com/forms/d/e/1FAIpQLSf_30xv8YfjHE9CnXSsT0UhJSbckyzcPl5vb9EVxg-78cHC_w/viewform',
    },
    mentee: {
      label: 'WMW SYP (mentee) application',
      href: 'https://docs.google.com/forms/d/e/1FAIpQLSfdyl7b31CEvNogQcN6-D4yctv9DGn3ToX8o3QXawPmbKWKzg/viewform',
    },
  },
};

export const DEFAULT_SETTINGS: SiteSettings = { calendar: DEFAULT_CALENDAR, forms: DEFAULT_FORMS };

/**
 * What every reader of `COHORT` / `APPLICATION_FORMS` sees right now. On
 * globalThis because Next.js can load this module more than once in one
 * server (route handlers and pages are bundled apart): a save made through
 * the admin API has to be what the next page render reads.
 */
const shared = globalThis as unknown as { __ghmpSettings?: { current: SiteSettings } };
const live = (shared.__ghmpSettings ??= { current: DEFAULT_SETTINGS });

export const currentSettings = () => live.current;

/** Replaces the current settings. Called by the server loader and the browser provider only. */
export function applySettings(settings: SiteSettings) {
  live.current = settings;
}

const reader = <T extends object>(pick: () => T): T =>
  new Proxy({} as T, {
    get: (_t, key) => (pick() as Record<string | symbol, unknown>)[key],
    has: (_t, key) => key in pick(),
    ownKeys: () => Reflect.ownKeys(pick()),
    getOwnPropertyDescriptor: (_t, key) => Reflect.getOwnPropertyDescriptor(pick(), key),
  });

/** The current cohort calendar. */
export const COHORT: Calendar = reader(() => live.current.calendar);
/** The current application form links. */
export const APPLICATION_FORMS: ApplicationForms = reader(() => live.current.forms);

/** "2026-09-30" → "30 September 2026". */
export const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** "2026-09-30" → "30 September", for a date inside the cohort's own year. */
const dayMonth = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });

export type CohortStage = { headline: string; detail: string };

/** Where the cohort year is on `today`, phrased for a prospective applicant. */
export function cohortStage(today = new Date(), cal: Calendar = live.current.calendar): CohortStage {
  const at = (iso: string) => new Date(`${iso}T00:00:00Z`).getTime();
  const t = today.getTime();
  if (t < at(cal.mentorCallOpens)) {
    return {
      headline: `Applications for the ${cal.label} cohort open soon`,
      detail: `Mentor applications open on ${dayMonth(cal.mentorCallOpens)}; SYP applications follow on ${dayMonth(cal.menteeCallOpens)}.`,
    };
  }
  if (t < at(cal.menteeCallOpens)) {
    return {
      headline: 'Mentor applications are open',
      detail: `SYP applications open on ${dayMonth(cal.menteeCallOpens)}. Mentorship runs from ${longDate(cal.starts)} to ${longDate(cal.ends)}.`,
    };
  }
  if (t < at(cal.selectionEnds)) {
    return {
      headline: 'SYP applications are open',
      detail: `Selection and matching happen in ${cal.matchingMonth}; the mentorship launches on ${longDate(cal.starts)}.`,
    };
  }
  if (t < at(cal.starts)) {
    return {
      headline: `The ${cal.label} cohort launches on ${longDate(cal.starts)}`,
      detail: 'Selection is complete and the people selected are being emailed a link to set up their account.',
    };
  }
  if (t <= at(cal.ends)) {
    return {
      headline: `The ${cal.label} cohort is underway`,
      detail: `Mentorship runs until ${longDate(cal.ends)}. The next call for applications opens in the autumn.`,
    };
  }
  return {
    headline: `The ${cal.label} cohort has finished`,
    detail: 'The next call for mentors and SYPs opens in the autumn.',
  };
}
