import { nextId, store } from './data/store';
import { persistDelete, persistInsert, persistUpdate, persistUpsert } from './data/persist';
import {
  getCurrentMentorshipsForMentor,
  getPeopleByRole,
  getPerson,
  type ProgrammeScope,
} from './db';
import { categoryLabel, categoryOf, parseCategory, type PersonCategory } from './categories';
import { removeLmsFiles, saveLmsFile } from './lms-files';
import { TABLES } from './supabase';
import type { CallSession, LmsModule, LmsProgress, LmsResource, Meeting, Mentorship, Person } from './types';

/**
 * Learning modules — two tracks, General and WMW.
 *
 * Admins build each track: ordered stages (modules), each holding resources,
 * an uploaded PDF or a link (YouTube, Vimeo, Drive, any page). Every SYP works
 * through the track of the form they came through (`categoryOf`), in order:
 * the first stage is open, and each next one opens once the one before it is
 * complete, or when their mentor opens it by hand. A pair always shares a
 * track, since matching never pairs across the two forms.
 *
 * Who may do what (enforced here and in `/api/lms/*`):
 *   - admins build both tracks;
 *   - an SYP sees only their own track, and opens only the unlocked stages;
 *   - a mentor follows their own SYPs this year, and may open a stage early or
 *     sign it off;
 *   - coordinators see per-mentor stats for their own programme, admins for
 *     every programme.
 */

/* -------------------------------------------------------------------------- */
/* Limits and validation                                                       */
/* -------------------------------------------------------------------------- */

export const LIMITS = {
  title: 160,
  description: 2_000,
  url: 2_000,
  note: 500,
  modulesPerTrack: 60,
  resourcesPerModule: 40,
} as const;

export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim().replace(/\s+\n/g, '\n');
  if (!text || text.length > max) return null;
  return text;
}

/**
 * A link an admin may add: http(s) only, so a `javascript:` or `data:` URL can
 * never end up as an href in a mentee's browser.
 */
export function safeResourceUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  if (!value || value.length > LIMITS.url) return null;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!url.hostname.includes('.') || url.username || url.password) return null;
  return url.toString();
}

/** What a link points at, for its icon and label. */
export function linkProvider(url: string | null): 'youtube' | 'vimeo' | 'drive' | 'web' {
  if (!url) return 'web';
  let host = '';
  try {
    host = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'web';
  }
  if (host === 'youtu.be' || host.endsWith('youtube.com')) return 'youtube';
  if (host.endsWith('vimeo.com')) return 'vimeo';
  if (host === 'drive.google.com' || host === 'docs.google.com') return 'drive';
  return 'web';
}

/* -------------------------------------------------------------------------- */
/* Reads                                                                       */
/* -------------------------------------------------------------------------- */

const byPosition = <T extends { position: number; createdAt?: string }>(a: T, b: T) =>
  a.position - b.position || (a.createdAt ?? '').localeCompare(b.createdAt ?? '');

export const getModule = (id: string) => store.lmsModules.find((m) => m.id === id);
export const getResource = (id: string) => store.lmsResources.find((r) => r.id === id);

export type Track = PersonCategory;
export const TRACKS: Track[] = ['general', 'wmw'];
export const parseTrack = parseCategory;
export const trackLabel = (track: Track) => (track === 'wmw' ? 'WMW track' : 'General mentorship track');

/** The track a person is on: the form they came through. */
export const trackOf = (p: { category?: PersonCategory | null; programmeId?: string }): Track => categoryOf(p);

export const getTrackModules = (track: Track) =>
  store.lmsModules.filter((m) => m.track === track).sort(byPosition);

export const getResources = (moduleId: string) =>
  store.lmsResources.filter((r) => r.moduleId === moduleId).sort(byPosition);

export const getProgress = (moduleId: string, menteeId: string) =>
  store.lmsProgress.find((p) => p.moduleId === moduleId && p.menteeId === menteeId);

/** A mentor's SYPs in this year's active pairings, as their dashboard lists them. */
export function mentorMentees(mentorId: string): Person[] {
  const ids = new Set(getCurrentMentorshipsForMentor(mentorId).map((m) => m.menteeId));
  return [...ids].map((id) => getPerson(id)).filter((p): p is Person => Boolean(p));
}

/** True while the two are actively paired (in any year still on record). */
export function isPaired(mentorId: string, menteeId: string): boolean {
  return store.mentorships.some(
    (m) => m.mentorId === mentorId && m.menteeId === menteeId && m.status === 'active',
  );
}

/* -------------------------------------------------------------------------- */
/* Unlocking                                                                   */
/* -------------------------------------------------------------------------- */

export type ModuleState = 'locked' | 'open' | 'completed';

export interface PathStep {
  mod: LmsModule;
  state: ModuleState;
  /** Why it is open: the first stage, the one before it is done, or the mentor opened it. */
  openedBy: 'first' | 'previous' | 'mentor' | null;
  progress: LmsProgress | undefined;
}

/**
 * An SYP's path through their track: `modules` are the track's modules (any
 * order), `progress` their own progress rows.
 */
export function buildPath(modules: LmsModule[], progress: LmsProgress[]): PathStep[] {
  const ordered = [...modules].sort(byPosition);
  const steps: PathStep[] = [];
  for (const [index, mod] of ordered.entries()) {
    const row = progress.find((p) => p.moduleId === mod.id);
    const previous = steps[index - 1];
    const openedBy: PathStep['openedBy'] =
      index === 0
        ? 'first'
        : previous?.state === 'completed'
          ? 'previous'
          : row?.unlockedAt
            ? 'mentor'
            : null;
    const state: ModuleState = row?.completedAt ? 'completed' : openedBy ? 'open' : 'locked';
    steps.push({ mod, state, openedBy: state === 'completed' ? openedBy ?? 'mentor' : openedBy, progress: row });
  }
  return steps;
}

/** An SYP's whole path, or [] for someone who is not an SYP. */
export function pathFor(menteeId: string): PathStep[] {
  const mentee = getPerson(menteeId);
  if (!mentee || mentee.role !== 'mentee') return [];
  return buildPath(
    getTrackModules(trackOf(mentee)),
    store.lmsProgress.filter((p) => p.menteeId === menteeId),
  );
}

/** One SYP's step for one module, or null when it is not on their track. */
export function stepFor(menteeId: string, moduleId: string): PathStep | null {
  return pathFor(menteeId).find((s) => s.mod.id === moduleId) ?? null;
}

/**
 * Whether this person may open a resource's file or link: an SYP once its
 * stage is open; mentors, coordinators and admins always (the tracks are the
 * programme's own material, not anyone's private work).
 */
export function canOpenResource(person: Pick<Person, 'id' | 'role'>, resource: LmsResource): boolean {
  if (!getModule(resource.moduleId)) return false;
  if (person.role === 'mentee') {
    const step = stepFor(person.id, resource.moduleId);
    return step !== null && step.state !== 'locked';
  }
  return person.role === 'mentor' || person.role === 'coordinator' || person.role === 'admin';
}

/* -------------------------------------------------------------------------- */
/* Admin writes                                                                */
/* -------------------------------------------------------------------------- */

const now = () => new Date().toISOString();

export type Outcome<T> = { ok: true; value: T } | { ok: false; status: 400 | 404 | 409; error: string };
const fail = (status: 400 | 404 | 409, error: string): { ok: false; status: 400 | 404 | 409; error: string } => ({
  ok: false,
  status,
  error,
});

export async function createModule(
  admin: Person,
  input: { track?: unknown; title?: unknown; description?: unknown },
): Promise<Outcome<LmsModule>> {
  const track = parseTrack(input.track);
  if (!track) return fail(400, 'Choose the General or the WMW track.');
  const title = cleanText(input.title, LIMITS.title);
  if (!title) return fail(400, `Give the module a title (up to ${LIMITS.title} characters).`);
  const description =
    input.description === undefined || input.description === ''
      ? ''
      : cleanText(input.description, LIMITS.description);
  if (description === null) return fail(400, `Keep the description under ${LIMITS.description} characters.`);

  const existing = getTrackModules(track);
  if (existing.length >= LIMITS.modulesPerTrack) {
    return fail(409, `A track can have up to ${LIMITS.modulesPerTrack} modules.`);
  }
  const at = now();
  const mod: LmsModule = {
    id: nextId('mod'),
    track,
    title,
    description,
    position: existing.reduce((max, m) => Math.max(max, m.position), -1) + 1,
    createdBy: admin.id,
    createdAt: at,
    updatedAt: at,
  };
  store.lmsModules.push(mod);
  await persistInsert(TABLES.lmsModules, mod);
  return { ok: true, value: mod };
}

export async function updateModule(
  mod: LmsModule,
  input: { title?: unknown; description?: unknown },
): Promise<Outcome<LmsModule>> {
  const patch: Partial<LmsModule> = {};
  if (input.title !== undefined) {
    const title = cleanText(input.title, LIMITS.title);
    if (!title) return fail(400, `Give the module a title (up to ${LIMITS.title} characters).`);
    patch.title = title;
  }
  if (input.description !== undefined) {
    const description = input.description === '' ? '' : cleanText(input.description, LIMITS.description);
    if (description === null) return fail(400, `Keep the description under ${LIMITS.description} characters.`);
    patch.description = description;
  }
  patch.updatedAt = now();
  Object.assign(mod, patch);
  await persistUpdate(TABLES.lmsModules, { id: mod.id }, patch);
  return { ok: true, value: mod };
}

/** Swaps a module with its neighbour in its track. */
export async function moveModule(mod: LmsModule, direction: 'up' | 'down'): Promise<Outcome<LmsModule>> {
  const list = getTrackModules(mod.track);
  const index = list.findIndex((m) => m.id === mod.id);
  const other = list[direction === 'up' ? index - 1 : index + 1];
  if (!other) return { ok: true, value: mod };
  // Renumber the whole list so equal positions (from concurrent creates) sort out.
  const reordered = [...list];
  reordered[index] = other;
  reordered[list.indexOf(other)] = mod;
  const at = now();
  for (const [position, m] of reordered.entries()) {
    if (m.position === position) continue;
    m.position = position;
    m.updatedAt = at;
    await persistUpdate(TABLES.lmsModules, { id: m.id }, { position, updatedAt: at });
  }
  return { ok: true, value: mod };
}

export async function deleteModule(mod: LmsModule): Promise<void> {
  const resources = getResources(mod.id);
  await removeLmsFiles(resources.map((r) => r.filePath).filter((p): p is string => Boolean(p)));
  store.lmsResources = store.lmsResources.filter((r) => r.moduleId !== mod.id);
  store.lmsProgress = store.lmsProgress.filter((p) => p.moduleId !== mod.id);
  store.lmsModules = store.lmsModules.filter((m) => m.id !== mod.id);
  // Resources and progress go with it (on delete cascade).
  await persistDelete(TABLES.lmsModules, { id: mod.id });
}

function nextResourcePosition(moduleId: string): Outcome<number> {
  const list = getResources(moduleId);
  if (list.length >= LIMITS.resourcesPerModule) {
    return fail(409, `A module can hold up to ${LIMITS.resourcesPerModule} resources.`);
  }
  return { ok: true, value: list.reduce((max, r) => Math.max(max, r.position), -1) + 1 };
}

/** An optional note: '' when none is given, null when it is too long. */
function cleanNote(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return '';
  return cleanText(value, LIMITS.note);
}
const noteTooLong = () => fail(400, `Keep the note under ${LIMITS.note} characters.`);

export async function addLinkResource(
  mod: LmsModule,
  input: { title?: unknown; url?: unknown; note?: unknown },
): Promise<Outcome<LmsResource>> {
  const url = safeResourceUrl(input.url);
  if (!url) return fail(400, 'Paste a full web link (https://…).');
  const note = cleanNote(input.note);
  if (note === null) return noteTooLong();
  const title = cleanText(input.title, LIMITS.title) ?? (input.title ? null : new URL(url).hostname);
  if (!title) return fail(400, `Keep the title under ${LIMITS.title} characters.`);
  const position = nextResourcePosition(mod.id);
  if (!position.ok) return position;
  const resource: LmsResource = {
    id: nextId('res'),
    moduleId: mod.id,
    kind: 'link',
    title,
    note,
    url,
    filePath: null,
    fileName: null,
    fileSize: null,
    position: position.value,
    createdAt: now(),
  };
  store.lmsResources.push(resource);
  await persistInsert(TABLES.lmsResources, resource);
  await touch(mod);
  return { ok: true, value: resource };
}

/** Stores the bytes, then records the resource. Bytes must already be checked as a PDF. */
export async function addPdfResource(
  mod: LmsModule,
  input: { title?: unknown; note?: unknown; fileName: string; bytes: Uint8Array },
): Promise<Outcome<LmsResource>> {
  const note = cleanNote(input.note);
  if (note === null) return noteTooLong();
  const fileName = (input.fileName || 'document.pdf').replace(/[\\/\u0000-\u001f]/g, '_').slice(0, 200);
  const title =
    cleanText(input.title, LIMITS.title) ??
    (input.title ? null : fileName.replace(/\.pdf$/i, '').slice(0, LIMITS.title) || 'Document');
  if (!title) return fail(400, `Keep the title under ${LIMITS.title} characters.`);
  const position = nextResourcePosition(mod.id);
  if (!position.ok) return position;
  const id = nextId('res');
  // The path never uses the uploaded name, so nothing a user types reaches storage keys.
  const filePath = `${mod.track}/${mod.id}/${id}.pdf`;
  await saveLmsFile(filePath, input.bytes);
  const resource: LmsResource = {
    id,
    moduleId: mod.id,
    kind: 'pdf',
    title,
    note,
    url: null,
    filePath,
    fileName,
    fileSize: input.bytes.byteLength,
    position: position.value,
    createdAt: now(),
  };
  store.lmsResources.push(resource);
  try {
    await persistInsert(TABLES.lmsResources, resource);
  } catch (error) {
    store.lmsResources = store.lmsResources.filter((r) => r.id !== id);
    await removeLmsFiles([filePath]);
    throw error;
  }
  await touch(mod);
  return { ok: true, value: resource };
}

/** Changes a resource's title or note. */
export async function updateResource(
  resource: LmsResource,
  input: { title?: unknown; note?: unknown },
): Promise<Outcome<LmsResource>> {
  const patch: Partial<LmsResource> = {};
  if (input.title !== undefined) {
    const title = cleanText(input.title, LIMITS.title);
    if (!title) return fail(400, `Give it a title (up to ${LIMITS.title} characters).`);
    patch.title = title;
  }
  if (input.note !== undefined) {
    const note = cleanNote(input.note);
    if (note === null) return noteTooLong();
    patch.note = note;
  }
  Object.assign(resource, patch);
  await persistUpdate(TABLES.lmsResources, { id: resource.id }, patch);
  const mod = getModule(resource.moduleId);
  if (mod) await touch(mod);
  return { ok: true, value: resource };
}

export async function deleteResource(resource: LmsResource): Promise<void> {
  if (resource.filePath) await removeLmsFiles([resource.filePath]);
  store.lmsResources = store.lmsResources.filter((r) => r.id !== resource.id);
  await persistDelete(TABLES.lmsResources, { id: resource.id });
  // Drop the tick from anyone who had it, so "all done" stays true to the list.
  for (const row of store.lmsProgress.filter((p) => p.completedResourceIds.includes(resource.id))) {
    row.completedResourceIds = row.completedResourceIds.filter((id) => id !== resource.id);
    await persistUpdate(TABLES.lmsProgress, { id: row.id }, { completedResourceIds: row.completedResourceIds });
  }
  const mod = getModule(resource.moduleId);
  if (mod) await touch(mod);
}

async function touch(mod: LmsModule) {
  mod.updatedAt = now();
  await persistUpdate(TABLES.lmsModules, { id: mod.id }, { updatedAt: mod.updatedAt });
}

/* -------------------------------------------------------------------------- */
/* Progress                                                                    */
/* -------------------------------------------------------------------------- */

function progressRow(moduleId: string, menteeId: string): LmsProgress {
  const existing = getProgress(moduleId, menteeId);
  if (existing) return existing;
  const row: LmsProgress = {
    id: nextId('lp'),
    moduleId,
    menteeId,
    completedResourceIds: [],
    completedAt: null,
    completedBy: null,
    unlockedAt: null,
    unlockedBy: null,
    updatedAt: now(),
  };
  store.lmsProgress.push(row);
  return row;
}

async function saveProgress(row: LmsProgress) {
  row.updatedAt = now();
  await persistUpsert(TABLES.lmsProgress, row);
}

/**
 * A mentee ticks (or unticks) a resource. Ticking the last one completes the
 * module, which opens the next; unticking one takes back a completion the
 * mentee made themselves (never one their mentor made).
 */
export async function setResourceDone(
  menteeId: string,
  resourceId: string,
  done: boolean,
): Promise<Outcome<LmsProgress>> {
  const resource = getResource(resourceId);
  const step = resource ? stepFor(menteeId, resource.moduleId) : null;
  if (!resource || !step) return fail(404, 'No such resource.');
  if (step.state === 'locked') return fail(409, 'Finish the stage before this one first.');

  const row = progressRow(resource.moduleId, menteeId);
  const ticked = new Set(row.completedResourceIds);
  if (done) ticked.add(resourceId);
  else ticked.delete(resourceId);
  const valid = new Set(getResources(resource.moduleId).map((r) => r.id));
  row.completedResourceIds = [...ticked].filter((id) => valid.has(id));

  const allDone = valid.size > 0 && [...valid].every((id) => ticked.has(id));
  if (allDone && !row.completedAt) {
    row.completedAt = now();
    row.completedBy = menteeId;
  } else if (!allDone && row.completedAt && row.completedBy === menteeId) {
    row.completedAt = null;
    row.completedBy = null;
  }
  await saveProgress(row);
  return { ok: true, value: row };
}

/** A mentee marks a whole module done — only once every resource in it is ticked. */
export async function completeModuleAsMentee(menteeId: string, moduleId: string): Promise<Outcome<LmsProgress>> {
  const step = stepFor(menteeId, moduleId);
  if (!step) return fail(404, 'No such module.');
  if (step.state === 'locked') return fail(409, 'Finish the stage before this one first.');
  const row = progressRow(moduleId, menteeId);
  if (row.completedAt) return { ok: true, value: row };
  const resources = getResources(moduleId);
  const missing = resources.filter((r) => !row.completedResourceIds.includes(r.id));
  if (missing.length > 0) {
    return fail(409, `Open and tick the ${missing.length} resource${missing.length === 1 ? '' : 's'} left first.`);
  }
  row.completedAt = now();
  row.completedBy = menteeId;
  await saveProgress(row);
  return { ok: true, value: row };
}

export type MentorAction = 'unlock' | 'lock' | 'complete' | 'reopen';
export const MENTOR_ACTIONS: MentorAction[] = ['unlock', 'lock', 'complete', 'reopen'];

/**
 * The mentor opens a module ahead of time, takes that back, signs it off as
 * complete, or reopens it. Only for their own SYP, on that SYP's track.
 */
export async function mentorSetProgress(
  mod: LmsModule,
  menteeId: string,
  action: MentorAction,
  mentorId: string,
): Promise<Outcome<LmsProgress>> {
  const mentee = getPerson(menteeId);
  if (!mentee || !isPaired(mentorId, menteeId) || trackOf(mentee) !== mod.track) {
    return fail(400, 'You can only steer your own SYPs, on their own track.');
  }
  const row = progressRow(mod.id, menteeId);
  const at = now();
  if (action === 'unlock') {
    row.unlockedAt = at;
    row.unlockedBy = mentorId;
  } else if (action === 'lock') {
    row.unlockedAt = null;
    row.unlockedBy = null;
  } else if (action === 'complete') {
    row.completedAt ??= at;
    row.completedBy = row.completedBy ?? mentorId;
  } else {
    row.completedAt = null;
    row.completedBy = null;
  }
  await saveProgress(row);
  return { ok: true, value: row };
}

/* -------------------------------------------------------------------------- */
/* Stats for coordinators and admins                                           */
/* -------------------------------------------------------------------------- */

export interface Attendance {
  /** Sessions the pair held (booked when both were in the call long enough, or logged). */
  held: number;
  /** Sessions the pairings plan for the year. */
  planned: number;
  /** Meetings whose time has passed with no session held (or the pairing's recorded count, if higher). */
  missed: number;
  /** Meetings still to come. */
  upcoming: number;
  /** In-app video calls opened where the pair were not together long enough. */
  noShowCalls: number;
  /** held / (held + missed), as a whole percentage, or null with nothing to measure. */
  rate: number | null;
}

export interface MenteeStat {
  menteeId: string;
  name: string;
  /** Stages on their track. */
  modulesShared: number;
  modulesCompleted: number;
  /** 0–100, or null while their track is empty. */
  completionPct: number | null;
  sessionsHeld: number;
}

export interface MentorStat {
  mentorId: string;
  name: string;
  programmeId: string;
  menteeCount: number;
  moduleCount: number;
  /** SYP × stage pairs on their tracks, and how many of them are complete. */
  assigned: number;
  completed: number;
  inProgress: number;
  locked: number;
  /** completed / assigned, 0–100, or null while the track is empty. */
  completionPct: number | null;
  attendance: Attendance;
  mentees: MenteeStat[];
}

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : null);

/**
 * One mentor's numbers, from plain data so it can be tested on its own.
 *
 * Completion counts only this year's SYPs (`mentorships`), each on their own
 * track. Attendance comes from the same pairings: the
 * sessions they held, the meetings that came and went without one, and the
 * in-app calls where the pair never overlapped.
 */
export function computeMentorStat(input: {
  mentor: Pick<Person, 'id' | 'name' | 'programmeId' | 'category'>;
  mentorships: Mentorship[];
  modules: LmsModule[];
  progress: LmsProgress[];
  meetings: Meeting[];
  calls: CallSession[];
  people: Pick<Person, 'id' | 'name' | 'programmeId' | 'category'>[];
  at?: number;
}): MentorStat {
  const at = input.at ?? Date.now();
  const pairings = input.mentorships.filter((m) => m.mentorId === input.mentor.id && m.status === 'active');
  const onTrack = (track: Track) => input.modules.filter((m) => m.track === track);
  const menteeIds = [...new Set(pairings.map((m) => m.menteeId))];

  let assigned = 0;
  let completed = 0;
  let inProgress = 0;
  let locked = 0;
  const mentees: MenteeStat[] = menteeIds.map((menteeId) => {
    const mentee = input.people.find((p) => p.id === menteeId);
    const steps = buildPath(
      onTrack(trackOf(mentee ?? input.mentor)),
      input.progress.filter((p) => p.menteeId === menteeId),
    );
    const done = steps.filter((s) => s.state === 'completed').length;
    assigned += steps.length;
    completed += done;
    locked += steps.filter((s) => s.state === 'locked').length;
    inProgress += steps.filter((s) => s.state === 'open').length;
    const sessionsHeld = pairings
      .filter((m) => m.menteeId === menteeId)
      .reduce((sum, m) => sum + m.sessionsCompleted, 0);
    return {
      menteeId,
      name: mentee?.name ?? 'Unknown mentee',
      modulesShared: steps.length,
      modulesCompleted: done,
      completionPct: pct(done, steps.length),
      sessionsHeld,
    };
  });

  const pairingIds = new Set(pairings.map((m) => m.id));
  const meetings = input.meetings.filter((m) => pairingIds.has(m.mentorshipId) && m.status !== 'cancelled');
  // Missed: meetings whose time passed with no session held. A pairing may
  // also carry a recorded count (the one the health score reads); take the
  // larger of the two per pairing so neither hides the other nor double-counts.
  const missed = pairings.reduce((sum, p) => {
    const lapsed = meetings.filter(
      (m) =>
        m.mentorshipId === p.id &&
        m.status === 'scheduled' &&
        Date.parse(m.startsAt) + m.durationMin * 60_000 < at,
    ).length;
    return sum + Math.max(lapsed, p.missedMeetings ?? 0);
  }, 0);
  const upcoming = meetings.filter((m) => m.status === 'scheduled' && Date.parse(m.startsAt) >= at).length;
  const noShowCalls = input.calls.filter(
    (c) => pairingIds.has(c.mentorshipId) && c.endedAt && c.held === false && (c.attendance?.length ?? 0) > 0,
  ).length;
  const held = pairings.reduce((sum, m) => sum + m.sessionsCompleted, 0);

  return {
    mentorId: input.mentor.id,
    name: input.mentor.name,
    programmeId: input.mentor.programmeId,
    menteeCount: menteeIds.length,
    moduleCount: onTrack(trackOf(input.mentor)).length,
    assigned,
    completed,
    inProgress,
    locked,
    completionPct: pct(completed, assigned),
    attendance: {
      held,
      planned: pairings.reduce((sum, m) => sum + m.sessionsPlanned, 0),
      missed,
      upcoming,
      noShowCalls,
      rate: pct(held, held + missed),
    },
    mentees,
  };
}

/** Every mentor in scope (this year's), with their numbers. */
export function mentorStats(scope: ProgrammeScope): MentorStat[] {
  return getPeopleByRole(scope, 'mentor').map((mentor) =>
    computeMentorStat({
      mentor,
      mentorships: getCurrentMentorshipsForMentor(mentor.id),
      modules: store.lmsModules,
      progress: store.lmsProgress,
      meetings: store.meetings,
      calls: store.calls,
      people: store.people,
    }),
  );
}

/** Programme-wide totals across a set of mentor stats. */
export function summarise(stats: MentorStat[]) {
  const sum = (pick: (s: MentorStat) => number) => stats.reduce((t, s) => t + pick(s), 0);
  const assigned = sum((s) => s.assigned);
  const completed = sum((s) => s.completed);
  const held = sum((s) => s.attendance.held);
  const missed = sum((s) => s.attendance.missed);
  return {
    mentors: stats.length,
    /** Mentors with at least one SYP past the first stage, or one stage done. */
    mentorsStarted: stats.filter((s) => s.completed > 0).length,
    assigned,
    completed,
    inProgress: sum((s) => s.inProgress),
    locked: sum((s) => s.locked),
    completionPct: pct(completed, assigned),
    held,
    missed,
    planned: sum((s) => s.attendance.planned),
    upcoming: sum((s) => s.attendance.upcoming),
    noShowCalls: sum((s) => s.attendance.noShowCalls),
    attendanceRate: pct(held, held + missed),
  };
}

/* -------------------------------------------------------------------------- */
/* Views sent to the browser                                                   */
/* -------------------------------------------------------------------------- */

/** A resource as the browser sees it: never the storage path. */
export function resourceView(r: LmsResource) {
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    note: r.note ?? '',
    url: r.kind === 'link' ? r.url : `/api/lms/resources/${r.id}/file`,
    provider: r.kind === 'link' ? linkProvider(r.url) : 'pdf',
    fileName: r.fileName,
    fileSize: r.fileSize,
  };
}
export type ResourceView = ReturnType<typeof resourceView>;

/** A module and its resources, as the admin's builder and a mentor's view show it. */
function moduleView(m: LmsModule) {
  return {
    id: m.id,
    title: m.title,
    description: m.description,
    position: m.position,
    resources: getResources(m.id).map(resourceView),
  };
}

/** What the admin's builder shows: both tracks, in order, with their resources. */
export function adminView() {
  return {
    tracks: TRACKS.map((track) => ({
      track,
      label: trackLabel(track),
      formLabel: categoryLabel(track),
      modules: getTrackModules(track).map(moduleView),
    })),
  };
}
export type AdminView = ReturnType<typeof adminView>;

/** What a mentor sees: their SYPs' track, and where each SYP is on it. */
export function mentorView(mentorId: string) {
  const track = trackOf(getPerson(mentorId) ?? {});
  const mentees = mentorMentees(mentorId);
  const paths = new Map(mentees.map((p) => [p.id, pathFor(p.id)]));
  return {
    track,
    label: trackLabel(track),
    mentees: mentees.map((p) => ({ id: p.id, name: p.name })),
    modules: getTrackModules(track).map((m) => ({
      ...moduleView(m),
      progress: mentees.map((p) => {
        const step = paths.get(p.id)!.find((s) => s.mod.id === m.id);
        return {
          menteeId: p.id,
          state: step?.state ?? 'locked',
          openedBy: step?.openedBy ?? null,
          resourcesDone: step?.progress?.completedResourceIds.length ?? 0,
        };
      }),
    })),
  };
}
export type MentorView = ReturnType<typeof mentorView>;

/** What an SYP sees: their track, locked stages as a title only, never their resources. */
export function menteeView(menteeId: string) {
  const track = trackOf(getPerson(menteeId) ?? {});
  return {
    track,
    label: trackLabel(track),
    modules: pathFor(menteeId).map((s) => ({
      id: s.mod.id,
      title: s.mod.title,
      description: s.state === 'locked' ? '' : s.mod.description,
      state: s.state,
      openedBy: s.openedBy,
      completedAt: s.progress?.completedAt ?? null,
      resourceCount: getResources(s.mod.id).length,
      completedResourceIds: s.progress?.completedResourceIds ?? [],
      resources: s.state === 'locked' ? [] : getResources(s.mod.id).map(resourceView),
    })),
  };
}
export type MenteeView = ReturnType<typeof menteeView>;
