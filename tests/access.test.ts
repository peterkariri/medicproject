import { beforeEach, describe, expect, it } from 'vitest';
import { __resetStore, getMentorship } from '@/lib/db';
import { DEMO_PROGRAMME_ID } from '@/lib/seed';
import {
  accessLevel,
  canReadMentorship,
  canReadPrivate,
  isParticipant,
  resolveMentorship,
  type Principal,
} from '@/lib/auth/access';
import { safeNextPath } from '@/lib/roles';

/**
 * Regression tests for the object-level authorization layer.
 *
 * Every case here corresponds to something that was exploitable: a signed-in
 * mentee could read, post into and overwrite any other pairing's private data
 * purely by guessing its id, because the routes only ever checked the caller's
 * *role*.
 */

const OWN = 'ms-jenkins-chen';
const OTHER = 'ms-mchen-chen';

const MENTEE = 'p-sarah-jenkins';
const MENTOR = 'p-sarah-chen';

const as = (role: Principal['role'], id: string, programmeId = DEMO_PROGRAMME_ID): Principal => ({
  role,
  user: { id, programmeId },
});

const outsider = as('mentee', MENTEE);
const coordinator = as('coordinator', 'p-coordinator');
const institution = as('institution', 'p-institution');
const admin = as('admin', 'p-admin');

beforeEach(() => {
  __resetStore();
});

describe('participation', () => {
  it('recognises both sides of a pairing', () => {
    const pair = getMentorship(OWN)!;
    expect(isParticipant(pair, MENTEE)).toBe(true);
    expect(isParticipant(pair, MENTOR)).toBe(true);
  });

  it('does not treat an unrelated person as a participant', () => {
    expect(isParticipant(getMentorship(OTHER)!, MENTEE)).toBe(false);
  });
});

describe('access levels', () => {
  it('grants participants full access to their own pairing', () => {
    expect(accessLevel(outsider, getMentorship(OWN)!)).toBe('participant');
  });

  it('grants programme staff oversight of pairings they are not in', () => {
    const other = getMentorship(OTHER)!;
    expect(accessLevel(coordinator, other)).toBe('oversight');
    expect(accessLevel(institution, other)).toBe('oversight');
  });

  it("gives an unrelated mentee no access to someone else's pairing", () => {
    expect(accessLevel(outsider, getMentorship(OTHER)!)).toBe('none');
  });

  it("confines oversight to the coordinator's own programme", () => {
    // A coordinator whose own programme differs from the pairing's is not
    // "programme staff" for it — `programme.view` alone used to be enough,
    // which meant any coordinator anywhere could read (and, on
    // `programme.intervene` routes, mutate) any other programme's pairings
    // just by knowing the id.
    const otherTenantPairing = { ...getMentorship(OTHER)!, programmeId: 'prog-other' };
    expect(accessLevel(coordinator, otherTenantPairing)).toBe('none');
    expect(accessLevel(institution, otherTenantPairing)).toBe('none');
  });

  it('lets admin oversee every programme regardless of tenant', () => {
    const otherTenantPairing = { ...getMentorship(OTHER)!, programmeId: 'prog-other' };
    expect(accessLevel(admin, otherTenantPairing)).toBe('oversight');
  });
});

describe('private content', () => {
  it('keeps message bodies and shared notes inside the pairing', () => {
    const other = getMentorship(OTHER)!;
    expect(canReadPrivate(outsider, other)).toBe(false);
  });

  it('does not let programme oversight read private content', () => {
    // A coordinator can see that a pairing has gone quiet without reading the
    // conversation itself.
    const other = getMentorship(OTHER)!;
    expect(canReadMentorship(coordinator, other)).toBe(true);
    expect(canReadPrivate(coordinator, other)).toBe(false);
    expect(canReadPrivate(institution, other)).toBe(false);
  });

  it('allows a participant their own private content', () => {
    expect(canReadPrivate(outsider, getMentorship(OWN)!)).toBe(true);
  });

  it('retains admin access for platform support', () => {
    expect(canReadPrivate(admin, getMentorship(OTHER)!)).toBe(true);
  });
});

describe('resolveMentorship', () => {
  it("denies an outsider another pair's record", () => {
    const result = resolveMentorship(outsider, OTHER);
    expect(result.ok).toBe(false);
  });

  it('resolves the caller’s own record', () => {
    const result = resolveMentorship(outsider, OWN);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.mentorship.id).toBe(OWN);
  });

  it('reports a denial the same way as a genuine miss', () => {
    // Both answer 404 at the route layer so the endpoint cannot be used to
    // enumerate which mentorship ids exist.
    const denied = resolveMentorship(outsider, OTHER);
    const missing = resolveMentorship(outsider, 'ms-does-not-exist');
    expect(denied.ok).toBe(false);
    expect(missing.ok).toBe(false);
  });

  it('lets oversight read metadata but not private content', () => {
    expect(resolveMentorship(coordinator, OTHER, 'read').ok).toBe(true);
    expect(resolveMentorship(coordinator, OTHER, 'private').ok).toBe(false);
  });
});

describe('post-sign-in redirect', () => {
  it('honours a genuine relative path', () => {
    expect(safeNextPath('/roadmap', 'mentee')).toBe('/roadmap');
    expect(safeNextPath('/workspace/ms-1?tab=notes', 'mentor')).toBe('/workspace/ms-1?tab=notes');
  });

  it('falls back to the role home when no destination is given', () => {
    expect(safeNextPath(undefined, 'coordinator')).toBe('/coordinator');
    expect(safeNextPath('', 'admin')).toBe('/admin');
  });

  it('rejects protocol-relative URLs', () => {
    // The old `startsWith('/')` check accepted these, so
    // /login?next=//evil.com landed the user off-site after a real sign-in.
    expect(safeNextPath('//evil.com', 'mentee')).toBe('/dashboard');
    expect(safeNextPath('//evil.com/phish', 'mentee')).toBe('/dashboard');
  });

  it('rejects backslash and control-character variants', () => {
    expect(safeNextPath('/\\evil.com', 'mentee')).toBe('/dashboard');
    expect(safeNextPath('/\t/evil.com', 'mentee')).toBe('/dashboard');
    expect(safeNextPath('/\n//evil.com', 'mentee')).toBe('/dashboard');
  });

  it('rejects absolute URLs with a scheme', () => {
    expect(safeNextPath('https://evil.com', 'mentee')).toBe('/dashboard');
    expect(safeNextPath('javascript:alert(1)', 'mentee')).toBe('/dashboard');
  });
});
