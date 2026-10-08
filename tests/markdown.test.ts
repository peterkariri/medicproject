import { describe, expect, it } from 'vitest';
import { safeHref } from '@/lib/markdown';
import { slugify } from '@/lib/posts';

describe('safeHref — the one place a post could still execute something', () => {
  it('allows the link shapes a post legitimately needs', () => {
    expect(safeHref('https://who.int/mentorship')).toBe('https://who.int/mentorship');
    expect(safeHref('http://example.org')).toBe('http://example.org');
    expect(safeHref('/programs')).toBe('/programs');
    expect(safeHref('#section-two')).toBe('#section-two');
    expect(safeHref('mailto:hello@ghmp.health')).toBe('mailto:hello@ghmp.health');
    expect(safeHref('  https://who.int  ')).toBe('https://who.int');
  });

  it('refuses every scheme that can run code', () => {
    for (const href of [
      'javascript:alert(1)',
      'JavaScript:alert(1)',
      'JAVASCRIPT:alert(1)',
      'vbscript:msgbox(1)',
      'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
      'data:text/html,<script>alert(1)</script>',
      'file:///etc/passwd',
    ]) {
      expect(safeHref(href)).toBeNull();
    }
  });

  it('refuses a scheme hidden behind characters browsers strip', () => {
    // A browser discards leading control characters and newlines before
    // parsing a URL, so "\njavascript:" and "java\tscript:" both execute if
    // the check only looks at the string as written.
    expect(safeHref('\njavascript:alert(1)')).toBeNull();
    expect(safeHref('\tjavascript:alert(1)')).toBeNull();
    expect(safeHref('java\tscript:alert(1)')).toBeNull();
    expect(safeHref('\u0000javascript:alert(1)')).toBeNull();
  });

  it('refuses protocol-relative and empty links', () => {
    expect(safeHref('//evil.example.com')).toBeNull();
    expect(safeHref('/\\\\evil.example.com')).toBeNull();
    expect(safeHref('')).toBeNull();
    expect(safeHref('   ')).toBeNull();
  });
});

describe('slugify', () => {
  it('builds a readable URL segment from a title', () => {
    expect(slugify('Our 2027 Mentorship Cohort Opens')).toBe('our-2027-mentorship-cohort-opens');
  });

  it('keeps accented words readable instead of gutting them', () => {
    // Dropping the accent rather than the letter: "mentorias", not "mentor-as".
    expect(slugify('Mentorías en Perú')).toBe('mentorias-en-peru');
  });

  it('collapses punctuation and trims stray separators', () => {
    expect(slugify('  What now? — Part 2!  ')).toBe('what-now-part-2');
  });
});
