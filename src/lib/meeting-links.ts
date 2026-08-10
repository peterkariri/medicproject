import type { Meeting } from './types';

/**
 * Calendar and conferencing links.
 *
 * Everything here works with no credentials and no OAuth consent screen:
 *
 *   `googleCalendarUrl` — a Google Calendar "add event" template link. Opening
 *                         it drops a pre-filled event into the signed-in user's
 *                         own calendar, where Google's own notification
 *                         settings drive the reminders.
 *   `toIcs`             — a real RFC 5545 VEVENT with a VALARM, so Apple
 *                         Calendar, Outlook and everything else get the same
 *                         event and a 30-minute reminder.
 *   `safeJoinUrl`       — validates an operator-supplied Meet/Zoom/Teams link
 *                         before it is ever stored or rendered as an href.
 *
 * A two-way Google Calendar *sync* (reading a user's availability, writing
 * events server-side, auto-creating Meet conferences) needs a Google Cloud
 * project, an OAuth client and a verified consent screen. That is deliberately
 * out of scope here — these links give the user a working calendar entry and a
 * working join link today, without asking anyone for Google account access.
 */

/** Conferencing hosts an operator may point a session at. */
const ALLOWED_JOIN_HOSTS = [
  'meet.google.com',
  'zoom.us',
  'teams.microsoft.com',
  'teams.live.com',
  'whereby.com',
  'webex.com',
];

const hostAllowed = (host: string) =>
  ALLOWED_JOIN_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));

/**
 * Returns the URL only when it is a https link to a known conferencing host.
 *
 * Rejects `javascript:` and `data:` (stored XSS through the join button) and
 * arbitrary hosts (a phishing link mailed to a mentee inside a real invite).
 */
export function safeJoinUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:') return null;
  if (!hostAllowed(url.hostname.toLowerCase())) return null;
  return url.toString();
}

/** Human label for a validated join link, e.g. "Google Meet". */
export function joinProvider(url: string | null | undefined): string | null {
  const safe = safeJoinUrl(url);
  if (!safe) return null;
  const host = new URL(safe).hostname.toLowerCase();
  if (host.endsWith('meet.google.com')) return 'Google Meet';
  if (host.endsWith('zoom.us')) return 'Zoom';
  if (host.includes('teams')) return 'Microsoft Teams';
  if (host.endsWith('whereby.com')) return 'Whereby';
  if (host.endsWith('webex.com')) return 'Webex';
  return 'Video call';
}

const endOf = (meeting: Pick<Meeting, 'startsAt' | 'durationMin'>) =>
  new Date(new Date(meeting.startsAt).getTime() + meeting.durationMin * 60_000);

/** `20260813T100000Z` — the compact UTC form both Google and iCalendar use. */
export function toCalendarStamp(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return `${date.toISOString().replace(/[-:]/g, '').split('.')[0]}Z`;
}

export interface CalendarEvent {
  title: string;
  startsAt: string;
  durationMin: number;
  description?: string;
  location?: string | null;
  uid?: string;
}

export const eventFromMeeting = (
  meeting: Meeting,
  extra: { description?: string } = {},
): CalendarEvent => ({
  title: meeting.title,
  startsAt: meeting.startsAt,
  durationMin: meeting.durationMin,
  description: extra.description,
  location: safeJoinUrl(meeting.joinUrl) ?? undefined,
  uid: meeting.id,
});

/**
 * "Add to Google Calendar" template URL.
 *
 * This is Google's own public event-template endpoint — no API key, no OAuth.
 * The user stays in control: Google shows them the pre-filled event and they
 * press save, and their existing reminder defaults apply from there.
 */
export function googleCalendarUrl(event: CalendarEvent): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${toCalendarStamp(event.startsAt)}/${toCalendarStamp(endOf(event))}`,
  });
  if (event.description) params.set('details', event.description);
  if (event.location) params.set('location', event.location);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** Escapes the characters iCalendar treats as structure. */
const escapeIcs = (value: string) =>
  value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/**
 * Folds a content line to the 75-octet limit RFC 5545 specifies. Outlook in
 * particular rejects invites with over-long unfolded lines.
 */
function fold(line: string): string {
  if (line.length <= 75) return line;
  const parts = [line.slice(0, 75)];
  let rest = line.slice(75);
  while (rest.length > 74) {
    parts.push(` ${rest.slice(0, 74)}`);
    rest = rest.slice(74);
  }
  if (rest) parts.push(` ${rest}`);
  return parts.join('\r\n');
}

/**
 * A complete VCALENDAR for one session, including a 30-minute VALARM.
 *
 * `stamp` is injectable so tests get a deterministic DTSTAMP.
 */
export function toIcs(event: CalendarEvent, stamp: Date = new Date()): string {
  const uid = `${event.uid ?? 'session'}@ghmp.health`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GHMP//Career Intelligence//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${toCalendarStamp(stamp)}`,
    `DTSTART:${toCalendarStamp(event.startsAt)}`,
    `DTEND:${toCalendarStamp(endOf(event))}`,
    `SUMMARY:${escapeIcs(event.title)}`,
    ...(event.description ? [`DESCRIPTION:${escapeIcs(event.description)}`] : []),
    ...(event.location ? [`LOCATION:${escapeIcs(event.location)}`] : []),
    'STATUS:CONFIRMED',
    // The reminder itself — this is what makes the invite useful.
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Mentorship session in 30 minutes',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  // iCalendar requires CRLF line endings.
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
