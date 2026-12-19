/**
 * Which application form a mentor or SYP came through — the General
 * programme or Women Mentoring Women. The two are matched separately: a WMW
 * SYP is only ever paired with a WMW mentor, and a General SYP with a General
 * mentor, so specialised mentors are never used up by the other pool.
 *
 * Client-safe: no server imports, so the admin's upload dialog can use it.
 */
export type PersonCategory = 'general' | 'wmw';

export const CATEGORIES: { id: PersonCategory; label: string; short: string }[] = [
  { id: 'general', label: 'General programme', short: 'General' },
  { id: 'wmw', label: 'Women Mentoring Women', short: 'WMW' },
];

/** The demo/seeded WMW programme (see data/wmw-seed.ts); its people are WMW even without the field. */
const WMW_PROGRAMME_ID = 'prog-wmw';

export function categoryOf(p: { category?: PersonCategory | null; programmeId?: string }): PersonCategory {
  if (p.category === 'general' || p.category === 'wmw') return p.category;
  return p.programmeId === WMW_PROGRAMME_ID ? 'wmw' : 'general';
}

export function parseCategory(value: unknown): PersonCategory | null {
  return value === 'general' || value === 'wmw' ? value : null;
}

export const categoryLabel = (c: PersonCategory) => CATEGORIES.find((x) => x.id === c)!.label;
export const categoryShort = (c: PersonCategory) => CATEGORIES.find((x) => x.id === c)!.short;
