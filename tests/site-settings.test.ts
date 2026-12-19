import { afterEach, describe, expect, it } from 'vitest';
import { COHORT, DEFAULT_SETTINGS, applySettings, cohortStage } from '@/lib/calendar';
import { FAQS } from '@/content/faq';
import { parseCalendar, parseForms, saveSiteSettings } from '@/lib/site-settings';

afterEach(() => applySettings(DEFAULT_SETTINGS));

const cal = DEFAULT_SETTINGS.calendar;

describe('admin-edited calendar', () => {
  it('reaches the FAQ, the banner and every COHORT reader as soon as it is saved', async () => {
    const res = await saveSiteSettings('calendar', { ...cal, label: '2027–28', starts: '2027-12-26', ends: '2028-06-25' }, 'u');
    expect(res.ok).toBe(true);
    expect(COHORT.starts).toBe('2027-12-26');
    expect(FAQS.find((f) => f.q.startsWith('When does the programme start'))!.a).toContain('26 December 2027');
    expect(cohortStage(new Date('2027-12-01T00:00:00Z')).headline).toBe('The 2027–28 cohort launches on 26 December 2027');
  });

  it('refuses dates out of order, impossible dates and missing names', () => {
    expect(parseCalendar({ ...cal, ends: '2026-01-01' }).ok).toBe(false);
    expect(parseCalendar({ ...cal, starts: '2027-02-30' }).ok).toBe(false);
    expect(parseCalendar({ ...cal, label: '  ' }).ok).toBe(false);
    expect(parseCalendar({ ...cal, meetings: [{ date: 'soon' }] }).ok).toBe(false);
  });

  it('sorts meetings by date and keeps notes', () => {
    const r = parseCalendar({ ...cal, meetings: [{ date: '2027-02-28' }, { date: '2026-12-27', note: 'Launch' }] });
    expect(r.ok && r.value.meetings).toEqual([{ date: '2026-12-27', note: 'Launch' }, { date: '2027-02-28' }]);
  });
});

describe('admin-edited form links', () => {
  it('accepts https links and refuses anything else', () => {
    expect(parseForms(DEFAULT_SETTINGS.forms).ok).toBe(true);
    const bad = (href: string) =>
      parseForms({ ...DEFAULT_SETTINGS.forms, wmw: { ...DEFAULT_SETTINGS.forms.wmw, mentor: { label: 'x', href } } }).ok;
    expect(bad('http://docs.google.com/forms/x')).toBe(false);
    expect(bad('javascript:alert(1)')).toBe(false);
    expect(bad('not a link')).toBe(false);
  });
});
