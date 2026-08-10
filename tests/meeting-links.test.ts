import { describe, expect, it } from 'vitest';
import {
  eventFromMeeting,
  googleCalendarUrl,
  joinProvider,
  safeJoinUrl,
  toCalendarStamp,
  toIcs,
} from '@/lib/meeting-links';
import type { Meeting } from '@/lib/types';

const STAMP = new Date('2026-08-10T09:00:00.000Z');

const meeting: Meeting = {
  id: 'mt-1',
  mentorshipId: 'ms-1',
  title: 'Quarterly Review',
  startsAt: '2026-08-13T10:00:00.000Z',
  durationMin: 45,
  status: 'scheduled',
  modality: 'video',
  joinUrl: 'https://meet.google.com/abc-defg-hij',
};

describe('join link validation', () => {
  it('accepts https links to known conferencing hosts', () => {
    expect(safeJoinUrl('https://meet.google.com/abc-defg-hij')).toBe(
      'https://meet.google.com/abc-defg-hij',
    );
    expect(safeJoinUrl('https://ghmp.zoom.us/j/123456')).toBe('https://ghmp.zoom.us/j/123456');
    expect(safeJoinUrl('https://teams.microsoft.com/l/meetup-join/x')).toBeTruthy();
  });

  it('rejects javascript: and data: URLs', () => {
    // The value is rendered as an href, so this would be stored XSS.
    expect(safeJoinUrl('javascript:alert(document.cookie)')).toBeNull();
    expect(safeJoinUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
  });

  it('rejects plain http', () => {
    expect(safeJoinUrl('http://meet.google.com/abc')).toBeNull();
  });

  it('rejects unknown hosts', () => {
    // A phishing link inside a genuine-looking invite.
    expect(safeJoinUrl('https://evil.com/meet.google.com')).toBeNull();
    expect(safeJoinUrl('https://meet.google.com.evil.com/x')).toBeNull();
  });

  it('handles empty and malformed input', () => {
    expect(safeJoinUrl(null)).toBeNull();
    expect(safeJoinUrl(undefined)).toBeNull();
    expect(safeJoinUrl('   ')).toBeNull();
    expect(safeJoinUrl('not a url')).toBeNull();
  });

  it('names the provider for the join button', () => {
    expect(joinProvider('https://meet.google.com/abc-defg-hij')).toBe('Google Meet');
    expect(joinProvider('https://ghmp.zoom.us/j/1')).toBe('Zoom');
    expect(joinProvider('https://evil.com/x')).toBeNull();
  });
});

describe('calendar stamps', () => {
  it('produces the compact UTC form Google and iCalendar expect', () => {
    expect(toCalendarStamp('2026-08-13T10:00:00.000Z')).toBe('20260813T100000Z');
  });
});

describe('Google Calendar template link', () => {
  const url = googleCalendarUrl(eventFromMeeting(meeting));

  it('points at Google’s own public template endpoint', () => {
    expect(url.startsWith('https://calendar.google.com/calendar/render?')).toBe(true);
    expect(url).toContain('action=TEMPLATE');
  });

  it('carries the title and the start/end range', () => {
    const params = new URL(url).searchParams;
    expect(params.get('text')).toBe('Quarterly Review');
    // 10:00 + 45 minutes.
    expect(params.get('dates')).toBe('20260813T100000Z/20260813T104500Z');
  });

  it('passes the join link through as the location', () => {
    expect(new URL(url).searchParams.get('location')).toBe('https://meet.google.com/abc-defg-hij');
  });

  it('drops a location that failed validation', () => {
    const unsafe = { ...meeting, joinUrl: 'javascript:alert(1)' };
    expect(new URL(googleCalendarUrl(eventFromMeeting(unsafe))).searchParams.get('location')).toBeNull();
  });
});

describe('ICS invite', () => {
  const ics = toIcs(eventFromMeeting(meeting), STAMP);

  it('is a well-formed VCALENDAR', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR')).toBe(true);
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
    expect(ics).toContain('VERSION:2.0');
  });

  it('uses CRLF line endings as RFC 5545 requires', () => {
    expect(ics).toContain('\r\n');
    // No bare LF outside a CRLF pair.
    expect(/[^\r]\n/.test(ics)).toBe(false);
  });

  it('carries the event window and a stable UID', () => {
    expect(ics).toContain('DTSTART:20260813T100000Z');
    expect(ics).toContain('DTEND:20260813T104500Z');
    expect(ics).toContain('UID:mt-1@ghmp.health');
    expect(ics).toContain('DTSTAMP:20260810T090000Z');
  });

  it('includes a 30-minute reminder — the point of the invite', () => {
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).toContain('TRIGGER:-PT30M');
    expect(ics).toContain('END:VALARM');
  });

  it('escapes characters iCalendar treats as structure', () => {
    const tricky = toIcs(
      { title: 'Review; part 2, final', startsAt: meeting.startsAt, durationMin: 30 },
      STAMP,
    );
    expect(tricky).toContain('SUMMARY:Review\\; part 2\\, final');
  });

  it('folds long lines to the 75-octet limit', () => {
    const long = toIcs(
      { title: 'x'.repeat(300), startsAt: meeting.startsAt, durationMin: 30 },
      STAMP,
    );
    for (const line of long.split('\r\n')) {
      expect(line.length).toBeLessThanOrEqual(75);
    }
  });
});
