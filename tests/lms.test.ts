import { beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * Learning modules: the unlock rules, the stats coordinators see, and who may
 * do what against the real route handlers (cookie jar mocked, as in
 * roles.test.ts; everything else is the in-memory store).
 */
const jar = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    has: (name: string) => jar.has(name),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
  }),
  headers: async () => new Headers({ 'user-agent': 'vitest' }),
}));

import * as lmsRoute from '@/app/api/lms/route';
import * as modulesRoute from '@/app/api/lms/modules/route';
import * as moduleRoute from '@/app/api/lms/modules/[id]/route';
import * as resourcesRoute from '@/app/api/lms/modules/[id]/resources/route';
import * as resourceRoute from '@/app/api/lms/resources/[id]/route';
import * as fileRoute from '@/app/api/lms/resources/[id]/file/route';
import * as progressRoute from '@/app/api/lms/progress/route';
import * as statsRoute from '@/app/api/lms/stats/route';
import { SESSION_COOKIE, sessionCookieValue } from '@/lib/auth/session';
import { __resetAuthStore, createSession, createUser } from '@/lib/auth/store';
import { __resetRateLimits } from '@/lib/auth/rate-limit';
import { ALL_PROGRAMMES, __resetStore, getPeopleByRole, getPerson } from '@/lib/db';
import { store } from '@/lib/data/store';
import { buildPath, computeMentorStat, linkProvider, safeResourceUrl, summarise, trackOf } from '@/lib/lms';
import { looksLikePdf } from '@/lib/lms-files';
import type { CallSession, LmsModule, LmsProgress, Meeting, Mentorship, Role } from '@/lib/types';

const MENTOR = 'p-sarah-chen';
const MENTEE = 'p-sarah-jenkins'; // paired with MENTOR (ms-jenkins-chen), General track
const ADMIN = 'p-nadia-farouk';

let seq = 0;
async function signInAs(role: Role, personId: string) {
  const person = getPerson(personId)!;
  const user = await createUser({
    email: `lms-${++seq}@example.org`,
    name: person.name,
    role,
    personId,
    password: 'CorrectHorse42',
    preVerified: true,
  });
  jar.set(SESSION_COOKIE, sessionCookieValue(await createSession(user.id, 'vitest')));
}

const req = (method: string, path: string, body?: unknown) =>
  new Request(`https://ghmp.test${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const json = async (res: Response) => (await res.json()) as { data?: any; error?: string };

/** An SYP on the General track who is not MENTOR's. */
const outsiderMentee = () =>
  store.mentorships.find(
    (m) => m.mentorId !== MENTOR && m.status === 'active' && m.menteeId !== MENTEE && trackOf(getPerson(m.menteeId)!) === 'general',
  )!.menteeId;
/** An SYP on the WMW track. */
const wmwMentee = () => getPeopleByRole(ALL_PROGRAMMES, 'mentee').find((p) => trackOf(p) === 'wmw')!.id;

async function asAdminCreate(title: string, track: 'general' | 'wmw' = 'general') {
  await signInAs('admin', ADMIN);
  const res = await modulesRoute.POST(req('POST', '/api/lms/modules', { title, track }));
  expect(res.status).toBe(201);
  return (await json(res)).data as LmsModule;
}
async function addLink(moduleId: string, url = 'https://www.youtube.com/watch?v=abc') {
  const res = await resourcesRoute.POST(req('POST', `/api/lms/modules/${moduleId}/resources`, { kind: 'link', url }), ctx(moduleId));
  expect(res.status).toBe(201);
  return (await json(res)).data as { id: string; url: string };
}
function pdfRequest(moduleId: string, bytes: Uint8Array, name = 'guide.pdf') {
  const form = new FormData();
  form.set('file', new Blob([bytes], { type: 'application/pdf' }), name);
  return new Request(`https://ghmp.test/api/lms/modules/${moduleId}/resources`, { method: 'POST', body: form });
}
const PDF = new TextEncoder().encode('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');

beforeEach(() => {
  __resetStore();
  __resetAuthStore();
  __resetRateLimits();
  jar.clear();
});

/* -------------------------------------------------------------------------- */

const mod = (id: string, position: number): LmsModule => ({
  id, track: 'general', title: id, description: '', position, createdBy: null,
  createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
});
const prog = (moduleId: string, patch: Partial<LmsProgress> = {}): LmsProgress => ({
  id: `p-${moduleId}`, moduleId, menteeId: 'e', completedResourceIds: [], completedAt: null, completedBy: null,
  unlockedAt: null, unlockedBy: null, updatedAt: '2026-01-01T00:00:00Z', ...patch,
});

describe('unlocking stage by stage', () => {
  const modules = [mod('c', 2), mod('a', 0), mod('b', 1)];

  it('opens the first module only, in position order', () => {
    expect(buildPath(modules, []).map((s) => [s.mod.id, s.state])).toEqual([
      ['a', 'open'], ['b', 'locked'], ['c', 'locked'],
    ]);
  });

  it('opens the next module once the one before is complete', () => {
    const path = buildPath(modules, [prog('a', { completedAt: '2026-02-01T00:00:00Z' })]);
    expect(path.map((s) => s.state)).toEqual(['completed', 'open', 'locked']);
    expect(path[1]!.openedBy).toBe('previous');
  });

  it('lets the mentor open a module ahead of time', () => {
    const path = buildPath(modules, [prog('c', { unlockedAt: '2026-02-01T00:00:00Z' })]);
    expect(path.map((s) => s.state)).toEqual(['open', 'locked', 'open']);
    expect(path[2]!.openedBy).toBe('mentor');
  });

  it('counts a module the mentor signed off as complete, even out of order', () => {
    const path = buildPath(modules, [prog('b', { completedAt: '2026-02-01T00:00:00Z' })]);
    expect(path.map((s) => s.state)).toEqual(['open', 'completed', 'open']);
  });

  it('only counts the modules it is given', () => {
    // 'b' is on another track, so finishing 'a' opens 'c' directly.
    const path = buildPath([mod('a', 0), mod('c', 2)], [prog('a', { completedAt: '2026-02-01T00:00:00Z' })]);
    expect(path.map((s) => s.state)).toEqual(['completed', 'open']);
  });
});

describe('links and files', () => {
  it('accepts web links and refuses script and data URLs', () => {
    expect(safeResourceUrl('youtube.com/watch?v=1')).toBe('https://youtube.com/watch?v=1');
    expect(safeResourceUrl('https://vimeo.com/123')).toBe('https://vimeo.com/123');
    expect(safeResourceUrl('javascript:alert(1)')).toBeNull();
    expect(safeResourceUrl('data:text/html,hi')).toBeNull();
    expect(safeResourceUrl('https://user:pw@evil.com')).toBeNull();
    expect(safeResourceUrl('')).toBeNull();
  });

  it('names the provider', () => {
    expect(linkProvider('https://youtu.be/x')).toBe('youtube');
    expect(linkProvider('https://drive.google.com/file/d/1')).toBe('drive');
    expect(linkProvider('https://example.org')).toBe('web');
  });

  it('knows a PDF by its bytes', () => {
    expect(looksLikePdf(PDF)).toBe(true);
    expect(looksLikePdf(new TextEncoder().encode('<html>not a pdf</html>'))).toBe(false);
  });
});

/* -------------------------------------------------------------------------- */

describe('stats per mentor', () => {
  const at = Date.parse('2026-06-01T12:00:00Z');
  const pair = (id: string, menteeId: string, sessionsCompleted: number): Mentorship => ({
    id, programmeId: 'p', mentorId: 'm', menteeId, track: 't', startedAt: '2026-01-01T00:00:00Z', status: 'active',
    sessionsCompleted, sessionsPlanned: 10, messagesLast30d: 0, lastActivityAt: '2026-05-01T00:00:00Z',
    goalsCompleted: 0, goalsTotal: 0, missedMeetings: 0, flags: [], clinicalHealth: 0, researchProgress: 0,
  });
  const meeting = (id: string, mentorshipId: string, startsAt: string, status: Meeting['status']): Meeting => ({
    id, mentorshipId, title: id, startsAt, durationMin: 30, status, modality: 'video',
  });

  it('gives completion as a percentage of each SYP\'s track, and attendance as counts', () => {
    // 'w' is on the WMW track: it counts for nobody here.
    const modules = [mod('a', 0), mod('b', 1), { ...mod('w', 0), track: 'wmw' as const }];
    const progress: LmsProgress[] = [
      { ...prog('a'), menteeId: 'e1', completedAt: '2026-02-01T00:00:00Z' },
      { ...prog('b'), id: 'x', menteeId: 'e1', completedAt: '2026-03-01T00:00:00Z' },
      { ...prog('a'), id: 'y', menteeId: 'e2', completedAt: '2026-03-01T00:00:00Z' },
    ];
    const calls: CallSession[] = [
      { id: 'c1', mentorshipId: 'ms2', startedBy: 'm', startedAt: '2026-05-01T00:00:00Z', endedAt: '2026-05-01T00:10:00Z',
        durationMin: 1, meetingId: null, held: false, attendance: [{ personId: 'm', joinedAt: '2026-05-01T00:00:00Z', lastSeenAt: '2026-05-01T00:10:00Z', leftAt: '2026-05-01T00:10:00Z' }] },
    ];
    const stat = computeMentorStat({
      mentor: { id: 'm', name: 'Mentor', programmeId: 'p', category: 'general' },
      mentorships: [pair('ms1', 'e1', 4), pair('ms2', 'e2', 2), { ...pair('ms3', 'e3', 9), mentorId: 'someone-else' }],
      modules,
      progress,
      meetings: [
        meeting('past-done', 'ms1', '2026-05-01T10:00:00Z', 'completed'),
        meeting('past-missed', 'ms2', '2026-05-20T10:00:00Z', 'scheduled'),
        meeting('cancelled', 'ms2', '2026-05-21T10:00:00Z', 'cancelled'),
        meeting('future', 'ms1', '2026-07-01T10:00:00Z', 'scheduled'),
        meeting('not-theirs', 'ms3', '2026-05-20T10:00:00Z', 'scheduled'),
      ],
      calls,
      people: [{ id: 'e1', name: 'One', programmeId: 'p', category: 'general' }, { id: 'e2', name: 'Two', programmeId: 'p', category: 'general' }],
      at,
    });

    expect(stat).toMatchObject({ menteeCount: 2, moduleCount: 2, assigned: 4, completed: 3, inProgress: 1, locked: 0, completionPct: 75 });
    expect(stat.attendance).toEqual({ held: 6, planned: 20, missed: 1, upcoming: 1, noShowCalls: 1, rate: 86 });
    expect(stat.mentees.map((e) => [e.name, e.completionPct, e.sessionsHeld])).toEqual([
      ['One', 100, 4],
      ['Two', 50, 2],
    ]);
  });

  it('says "nothing yet" rather than 0% while the track is empty and nothing is scheduled', () => {
    const stat = computeMentorStat({
      mentor: { id: 'm', name: 'Mentor', programmeId: 'p', category: 'general' },
      mentorships: [{ ...pair('ms1', 'e1', 0), sessionsPlanned: 0 }],
      modules: [], progress: [], meetings: [], calls: [], people: [], at,
    });
    expect(stat.completionPct).toBeNull();
    expect(stat.attendance.rate).toBeNull();
    expect(summarise([stat])).toMatchObject({ mentors: 1, mentorsStarted: 0, completionPct: null, attendanceRate: null });
  });

  it('counts a pairing\'s recorded missed meetings without double-counting lapsed ones', () => {
    const stat = computeMentorStat({
      mentor: { id: 'm', name: 'Mentor', programmeId: 'p', category: 'general' },
      mentorships: [{ ...pair('ms1', 'e1', 3), missedMeetings: 2 }, { ...pair('ms2', 'e2', 1), missedMeetings: 1 }],
      modules: [], progress: [], calls: [], people: [], at,
      meetings: [
        meeting('l1', 'ms2', '2026-05-01T10:00:00Z', 'scheduled'),
        meeting('l2', 'ms2', '2026-05-02T10:00:00Z', 'scheduled'),
      ],
    });
    expect(stat.attendance.missed).toBe(4); // 2 recorded on ms1, 2 lapsed on ms2 (> its 1 recorded)
    expect(stat.attendance.rate).toBe(50);
  });
});

/* -------------------------------------------------------------------------- */

describe('who may do what', () => {
  it('lets only admins build the tracks', async () => {
    expect((await modulesRoute.POST(req('POST', '/api/lms/modules', { title: 'x', track: 'general' }))).status).toBe(401);
    for (const [role, id] of [['mentee', MENTEE], ['mentor', MENTOR], ['coordinator', 'p-priya-raman']] as const) {
      await signInAs(role, id);
      expect((await modulesRoute.POST(req('POST', '/api/lms/modules', { title: 'x', track: 'general' }))).status).toBe(403);
    }
    await signInAs('admin', ADMIN);
    expect((await modulesRoute.POST(req('POST', '/api/lms/modules', { title: 'x' }))).status).toBe(400);
    expect((await modulesRoute.POST(req('POST', '/api/lms/modules', { title: 'x', track: 'other' }))).status).toBe(400);
  });

  it('lets no mentor change or delete a module', async () => {
    const created = await asAdminCreate('Track module');
    const link = await addLink(created.id);
    await signInAs('mentor', MENTOR);
    expect((await moduleRoute.PATCH(req('PATCH', '', { title: 'Hijacked' }), ctx(created.id))).status).toBe(403);
    expect((await moduleRoute.DELETE(req('DELETE', ''), ctx(created.id))).status).toBe(403);
    expect((await resourcesRoute.POST(req('POST', '', { url: 'https://x.org' }), ctx(created.id))).status).toBe(403);
    expect((await resourceRoute.DELETE(req('DELETE', ''), ctx(link.id))).status).toBe(403);
  });

  it('refuses a script link and a file that is not a PDF', async () => {
    const created = await asAdminCreate('Links');
    expect((await resourcesRoute.POST(req('POST', '', { url: 'javascript:alert(1)' }), ctx(created.id))).status).toBe(400);
    const html = await resourcesRoute.POST(pdfRequest(created.id, new TextEncoder().encode('<script>')), ctx(created.id));
    expect(html.status).toBe(400);
  });

  it('shows an SYP their own track only, locked modules without resources', async () => {
    const one = await asAdminCreate('One');
    await addLink(one.id);
    const two = await asAdminCreate('Two');
    await addLink(two.id, 'https://example.org/reading');
    await asAdminCreate('WMW only', 'wmw');

    const admin = (await json(await lmsRoute.GET())).data;
    expect(admin.tracks.map((t: any) => [t.track, t.modules.length])).toEqual([['general', 2], ['wmw', 1]]);

    await signInAs('mentee', MENTEE);
    const { data } = await json(await lmsRoute.GET());
    expect(data).toMatchObject({ role: 'mentee', track: 'general' });
    expect(data.modules.map((s: any) => [s.title, s.state, s.resources.length])).toEqual([
      ['One', 'open', 1],
      ['Two', 'locked', 0],
    ]);

    await signInAs('mentee', wmwMentee());
    const wmw = (await json(await lmsRoute.GET())).data;
    expect(wmw.track).toBe('wmw');
    expect(wmw.modules.map((s: any) => s.title)).toEqual(['WMW only']);
  });

  it('shows a mentor where each of their own SYPs is', async () => {
    const one = await asAdminCreate('One');
    await signInAs('mentor', MENTOR);
    const { data } = await json(await lmsRoute.GET());
    expect(data).toMatchObject({ role: 'mentor', track: 'general' });
    expect(data.mentees.map((m: any) => m.id)).toContain(MENTEE);
    expect(data.mentees.map((m: any) => m.id)).not.toContain(outsiderMentee());
    expect(data.modules[0].id).toBe(one.id);
    expect(data.modules[0].progress.find((p: any) => p.menteeId === MENTEE).state).toBe('open');
  });

  it('lets PFs read both tracks with their notes, but change nothing', async () => {
    const one = await asAdminCreate('One');
    const link = await addLink(one.id);
    await signInAs('coordinator', 'p-priya-raman');
    const { data } = await json(await lmsRoute.GET());
    expect(data.role).toBe('coordinator');
    expect(data.tracks.map((t: any) => [t.track, t.modules.length])).toEqual([['general', 1], ['wmw', 0]]);
    expect((await modulesRoute.POST(req('POST', '/api/lms/modules', { title: 'x', track: 'general' }))).status).toBe(403);
    expect((await resourceRoute.PATCH(req('PATCH', '', { note: 'x' }), ctx(link.id))).status).toBe(403);
  });

  it('keeps a note with each resource, which the admin can change and everyone on the track sees', async () => {
    const one = await asAdminCreate('One');
    const res = await resourcesRoute.POST(
      req('POST', '', { kind: 'link', url: 'https://www.youtube.com/watch?v=abc', note: 'Watch up to 12:00.' }),
      ctx(one.id),
    );
    const link = (await json(res)).data;
    expect(link.note).toBe('Watch up to 12:00.');
    expect((await resourceRoute.PATCH(req('PATCH', '', { note: 'x'.repeat(501) }), ctx(link.id))).status).toBe(400);
    const changed = await resourceRoute.PATCH(req('PATCH', '', { title: 'Intro video', note: 'Watch all of it.' }), ctx(link.id));
    expect((await json(changed)).data).toMatchObject({ title: 'Intro video', note: 'Watch all of it.' });

    await signInAs('mentee', MENTEE);
    const step = (await json(await lmsRoute.GET())).data.modules[0];
    expect(step.resources[0]).toMatchObject({ title: 'Intro video', note: 'Watch all of it.' });

    await signInAs('mentor', MENTOR);
    expect((await json(await lmsRoute.GET())).data.modules[0].resources[0].note).toBe('Watch all of it.');
    expect((await resourceRoute.PATCH(req('PATCH', '', { note: 'Mine now' }), ctx(link.id))).status).toBe(403);
  });

  it('lets coordinators and admins read stats, and nobody else', async () => {
    expect((await statsRoute.GET()).status).toBe(401);
    for (const [role, id] of [['mentee', MENTEE], ['mentor', MENTOR]] as const) {
      await signInAs(role, id);
      expect((await statsRoute.GET()).status).toBe(403);
    }
    await signInAs('coordinator', 'p-priya-raman');
    const coordinator = (await json(await statsRoute.GET())).data;
    const programme = getPerson('p-priya-raman')!.programmeId;
    expect(coordinator.mentors.length).toBeGreaterThan(0);
    expect(coordinator.mentors.every((m: any) => m.programmeId === programme)).toBe(true);

    await signInAs('admin', ADMIN);
    const admin = (await json(await statsRoute.GET())).data;
    expect(admin.mentors.length).toBeGreaterThan(coordinator.mentors.length);
  });
});

describe('working through a path', () => {
  it('opens the next stage when every resource is ticked, and takes it back on untick', async () => {
    const one = await asAdminCreate('One');
    const a = await addLink(one.id);
    const b = await addLink(one.id, 'https://example.org/b');
    const two = await asAdminCreate('Two');
    const c = await addLink(two.id, 'https://example.org/c');

    await signInAs('mentee', MENTEE);
    const tick = (resourceId: string, done = true) =>
      progressRoute.POST(req('POST', '/api/lms/progress', { resourceId, done }));
    const states = async () => (await json(await lmsRoute.GET())).data.modules.map((s: any) => s.state);

    expect((await tick(c.id)).status).toBe(409); // module two is still locked
    expect((await progressRoute.POST(req('POST', '', { moduleId: one.id, complete: true }))).status).toBe(409);

    expect((await tick(a.id)).status).toBe(200);
    expect((await tick(b.id)).status).toBe(200);
    expect(await states()).toEqual(['completed', 'open']);

    expect((await tick(b.id, false)).status).toBe(200);
    expect(await states()).toEqual(['open', 'locked']);
    expect((await tick(c.id)).status).toBe(409);

    await tick(b.id);
    expect((await tick(c.id)).status).toBe(200);
    expect(await states()).toEqual(['completed', 'completed']);
  });

  it('refuses a resource from the other track', async () => {
    const wmw = await asAdminCreate('WMW', 'wmw');
    const link = await addLink(wmw.id);
    await signInAs('mentee', MENTEE);
    expect((await progressRoute.POST(req('POST', '', { resourceId: link.id, done: true }))).status).toBe(404);
  });

  it('lets the mentor unlock and sign off a module for their own SYP only', async () => {
    const one = await asAdminCreate('One');
    await addLink(one.id);
    const two = await asAdminCreate('Two');

    await signInAs('mentor', MENTOR);
    const act = (moduleId: string, action: string, menteeId = MENTEE) =>
      progressRoute.POST(req('POST', '/api/lms/progress', { moduleId, menteeId, action }));
    expect((await act(two.id, 'unlock', outsiderMentee())).status).toBe(400);
    expect((await act(two.id, 'fly')).status).toBe(400);
    expect((await act(two.id, 'unlock')).status).toBe(200);
    expect((await act(one.id, 'complete')).status).toBe(200);

    await signInAs('mentee', MENTEE);
    expect((await json(await lmsRoute.GET())).data.modules.map((s: any) => s.state)).toEqual(['completed', 'open']);
    // An SYP cannot use the mentor's actions on themselves.
    const self = await progressRoute.POST(req('POST', '', { moduleId: two.id, menteeId: MENTEE, action: 'complete' }));
    expect(self.status).toBe(400);
  });

  it('serves a PDF to staff and mentors, and to an SYP once the module is open', async () => {
    const one = await asAdminCreate('One');
    await addLink(one.id);
    const two = await asAdminCreate('Two');
    const upload = await resourcesRoute.POST(pdfRequest(two.id, PDF), ctx(two.id));
    expect(upload.status).toBe(201);
    const pdf = (await json(upload)).data;
    expect(pdf.url).toBe(`/api/lms/resources/${pdf.id}/file`);

    const fetchFile = () => fileRoute.GET(req('GET', pdf.url), ctx(pdf.id));
    const asAdmin = await fetchFile();
    expect(asAdmin.status).toBe(200);
    expect(asAdmin.headers.get('content-type')).toBe('application/pdf');
    expect(new Uint8Array(await asAdmin.arrayBuffer())).toEqual(PDF);

    await signInAs('mentee', MENTEE);
    expect((await fetchFile()).status).toBe(404); // module two is locked

    await signInAs('mentor', MENTOR);
    expect((await fetchFile()).status).toBe(200);
    await progressRoute.POST(req('POST', '', { moduleId: two.id, menteeId: MENTEE, action: 'unlock' }));
    await signInAs('mentee', MENTEE);
    expect((await fetchFile()).status).toBe(200);

    await signInAs('mentee', wmwMentee());
    expect((await fetchFile()).status).toBe(404);
  });

  it('removes a module with its resources and progress', async () => {
    const one = await asAdminCreate('One');
    const a = await addLink(one.id);
    await signInAs('mentee', MENTEE);
    await progressRoute.POST(req('POST', '', { resourceId: a.id, done: true }));
    await signInAs('admin', ADMIN);
    expect((await moduleRoute.DELETE(req('DELETE', ''), ctx(one.id))).status).toBe(200);
    expect(store.lmsModules).toEqual([]);
    expect(store.lmsResources).toEqual([]);
    expect(store.lmsProgress).toEqual([]);
  });

  it('reorders modules within their track', async () => {
    const one = await asAdminCreate('One');
    await asAdminCreate('WMW', 'wmw');
    await asAdminCreate('Two');
    const res = await moduleRoute.PATCH(req('PATCH', '', { move: 'down' }), ctx(one.id));
    const general = (await json(res)).data.tracks.find((t: any) => t.track === 'general');
    expect(general.modules.map((m: any) => m.title)).toEqual(['Two', 'One']);
  });
});
