import { approveMatch, createPerson, getMentorshipsForMentee } from '@/lib/db';
import { categoryOf, type PersonCategory } from '@/lib/categories';
import { mentorshipCohort } from '@/lib/cohorts';
import { store } from '@/lib/data/store';
import { persistUpdate } from '@/lib/data/persist';
import { TABLES } from '@/lib/supabase';
import { activeLoad } from '@/lib/matching';
import { firstName } from '@/lib/format';
import { moveLoginToYear } from '@/lib/auth/relink';
import type { Mentorship, Person } from '@/lib/types';

/**
 * Pairs that were decided outside the platform — the WMW team's own matched
 * groups sheet: one mentor and a few mentees per group, each with a PF, a
 * score and a reason. The Match button would throw all of that away and pair
 * people itself, so this loads the groups as they are instead.
 *
 * People are found by email: anyone already on the platform keeps their
 * record and login and gains the year; anyone missing is created. Nothing is
 * emailed here — invites and match letters go out from the year's Send
 * letters step, where the admin decides when.
 */

export interface GroupRow {
  /** The spreadsheet row, for messages. */
  line: number;
  group: string;
  role: 'mentor' | 'mentee';
  name: string;
  email: string;
  pf: string;
  country: string;
  position: string;
  experience: string;
  topics: string;
  reason: string;
  goals: string;
  /** 0–10, as the sheet has it. */
  score: number | null;
  type: string;
}

export interface RowError {
  line: number;
  error: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Header wording → field, by the start of the (lower-cased) header. */
const COLUMNS: [keyof Omit<GroupRow, 'line' | 'score' | 'role'> | 'role' | 'score', (h: string) => boolean][] = [
  ['group', (h) => h === 'group' || h === 'group number' || h === 'group no'],
  ['role', (h) => h === 'role'],
  ['name', (h) => h === 'name' || h === 'full name'],
  ['email', (h) => h === 'email' || h.includes('email address') || h === 'e-mail'],
  ['pf', (h) => h === 'pf' || h.startsWith('assigned pf')],
  ['country', (h) => h === 'country'],
  ['position', (h) => h.startsWith('current position') || h === 'position'],
  ['experience', (h) => h === 'experience' || h.startsWith('years of experience')],
  ['topics', (h) => h.startsWith('top topics') || h === 'topics'],
  ['reason', (h) => h.startsWith('why this match')],
  ['goals', (h) => h.startsWith('goals the mentor')],
  ['score', (h) => h.startsWith('match score')],
  ['type', (h) => h === 'type'],
];

function columnFor(header: string) {
  const h = header.trim().toLowerCase();
  return COLUMNS.find(([, test]) => test(h))?.[0];
}

/** Reads the Groups sheet's rows (header → cell) into checked group rows. */
export function parseGroupRows(raw: Record<string, unknown>[]): { rows: GroupRow[]; errors: RowError[]; missing: string[] } {
  const headers = Object.keys(raw[0] ?? {});
  const found = new Map<string, string>();
  for (const h of headers) {
    const field = columnFor(h);
    if (field && !found.has(field)) found.set(field, h);
  }
  const missing = (['group', 'role', 'name', 'email'] as const).filter((f) => !found.has(f));
  if (missing.length) return { rows: [], errors: [], missing };

  const cell = (r: Record<string, unknown>, f: string) => {
    const h = found.get(f);
    const v = h === undefined ? undefined : r[h];
    return v == null ? '' : String(v).trim();
  };

  const rows: GroupRow[] = [];
  const errors: RowError[] = [];
  raw.forEach((r, i) => {
    const line = i + 2; // the header is row 1
    if (Object.values(r).every((v) => v == null || String(v).trim() === '')) return;
    const roleText = cell(r, 'role').toLowerCase();
    const role = roleText === 'mentor' ? 'mentor' : roleText === 'mentee' || roleText === 'syp' ? 'mentee' : null;
    const email = cell(r, 'email').toLowerCase();
    const name = cell(r, 'name');
    const group = cell(r, 'group');
    if (!group) return errors.push({ line, error: 'No group number' });
    if (!role) return errors.push({ line, error: `Role "${cell(r, 'role')}" is neither Mentor nor Mentee` });
    if (!name) return errors.push({ line, error: 'No name' });
    if (!EMAIL.test(email)) return errors.push({ line, error: `"${cell(r, 'email')}" is not an email address` });
    const scoreText = cell(r, 'score');
    const score = scoreText === '' || Number.isNaN(Number(scoreText)) ? null : Number(scoreText);
    rows.push({
      line,
      group,
      role,
      name,
      email,
      pf: cell(r, 'pf'),
      country: cell(r, 'country'),
      position: cell(r, 'position'),
      experience: cell(r, 'experience'),
      topics: cell(r, 'topics'),
      reason: cell(r, 'reason'),
      goals: cell(r, 'goals'),
      score: score === null ? null : Math.max(0, Math.min(10, score)),
      type: cell(r, 'type'),
    });
  });
  return { rows, errors, missing: [] };
}

export interface GroupPlan {
  group: string;
  pf: string;
  mentor: GroupRow;
  mentees: GroupRow[];
}

/** Groups the rows: exactly one mentor and at least one mentee each, every person in one group only. */
export function groupRows(rows: GroupRow[]): { groups: GroupPlan[]; errors: RowError[] } {
  const errors: RowError[] = [];
  const byGroup = new Map<string, GroupRow[]>();
  for (const r of rows) byGroup.set(r.group, [...(byGroup.get(r.group) ?? []), r]);

  const seen = new Map<string, string>();
  const groups: GroupPlan[] = [];
  for (const [group, members] of byGroup) {
    const mentors = members.filter((m) => m.role === 'mentor');
    const mentees = members.filter((m) => m.role === 'mentee');
    if (mentors.length !== 1) {
      errors.push({ line: members[0].line, error: `Group ${group} has ${mentors.length} mentors; it needs exactly one` });
      continue;
    }
    if (mentees.length === 0) {
      errors.push({ line: mentors[0].line, error: `Group ${group} has no mentees` });
      continue;
    }
    let clash = false;
    for (const m of members) {
      const key = `${m.role}:${m.email}`;
      const other = seen.get(key);
      if (other !== undefined && !(m.role === 'mentor' && other !== group)) {
        // A mentee in two groups would be paired twice. A mentor leading two
        // groups is fine — their mentees are simply counted together.
        errors.push({ line: m.line, error: `${m.name} (${m.email}) is in group ${other} and group ${group}` });
        clash = true;
      }
      seen.set(key, group);
    }
    if (clash) continue;
    groups.push({ group, pf: mentors[0].pf || mentees[0].pf, mentor: mentors[0], mentees });
  }
  return { groups, errors };
}

export interface ImportOptions {
  programmeId: string;
  cohort: string;
  category: PersonCategory;
  decidedBy: string;
  /** People who have a login: preferred when one email has two records. */
  withLogin?: Set<string>;
}

export interface ImportSummary {
  groups: number;
  mentors: { existing: number; created: number };
  mentees: { existing: number; created: number };
  /** Pairs newly recorded (or, in a preview, that would be). */
  paired: number;
  /** Already paired with the same mentor this year — left as they are. */
  alreadyPaired: number;
  /** Moved from the mentor the platform had them with to the sheet's. */
  moved: { name: string; from: string; to: string }[];
  /** Mentors whose limit was raised to fit their group. */
  capacityRaised: { name: string; from: number; to: number }[];
  /** PF names that matched a coordinator, and those that did not. */
  pfs: { name: string; coordinator: string | null }[];
  /** The same email held by someone in another role. */
  conflicts: { name: string; email: string; problem: string }[];
  failed: { name: string; email: string; error: string }[];
  /** People saved without a programme, now given this one. */
  programmeFixed: string[];
  /** An email with more than one record in the same role: which one was used, and the others left alone. */
  duplicates: { email: string; used: string; others: string[] }[];
  /**
   * Last year's SYPs (or mentors) in the other role this year whose login was
   * moved to this year's record, so signing in opens it.
   */
  loginsMoved: { name: string; email: string; from: string; to: string }[];
  sample: { group: string; pf: string; mentor: string; mentees: string[] }[];
}

const sameEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Everyone with this email in the programme — and anyone saved with no
 * programme at all, which an admin without one used to produce: they are the
 * same people, not strangers to create a second time.
 */
function findPerson(email: string, programmeId: string) {
  return store.people.filter((p) => (p.programmeId === programmeId || !p.programmeId) && sameEmail(p.email, email));
}

/**
 * The programme a set of groups belongs to: the one their mentors already
 * have, so an admin who isn't in a programme still loads into the right one.
 */
export function programmeOf(groups: GroupPlan[], fallback: string | null | undefined): string | null {
  const emails = new Set(groups.map((g) => g.mentor.email));
  const found = new Set(
    store.people
      .filter((p) => p.role === 'mentor' && p.programmeId && emails.has(p.email.trim().toLowerCase()))
      .map((p) => p.programmeId),
  );
  if (found.size === 1) return [...found][0]!;
  if (found.size > 1) return fallback && found.has(fallback) ? fallback : null;
  return fallback || null;
}

function coordinatorFor(pf: string, programmeId: string): Person | undefined {
  const wanted = pf.trim().toLowerCase();
  if (!wanted) return undefined;
  const coordinators = store.people.filter((p) => p.role === 'coordinator' && p.programmeId === programmeId);
  return (
    coordinators.find((c) => c.name.trim().toLowerCase() === wanted) ??
    coordinators.find((c) => firstName(c.name).toLowerCase() === wanted)
  );
}

function reasonFor(pf: string, row: GroupRow): string {
  const parts = [`Matched by the WMW team${pf ? ` (PF ${pf})` : ''}`];
  if (row.type) parts.push(row.type);
  if (row.reason) parts.push(row.reason);
  if (row.goals) parts.push(`Goals: ${row.goals}`);
  return parts.join(' · ').slice(0, 1000);
}

/**
 * Works out — or, with `apply`, carries out — loading the groups. One function
 * for both, so a preview that looks clean imports the same way.
 */
export async function importGroups(groups: GroupPlan[], opts: ImportOptions, apply: boolean): Promise<ImportSummary> {
  const summary: ImportSummary = {
    groups: groups.length,
    mentors: { existing: 0, created: 0 },
    mentees: { existing: 0, created: 0 },
    paired: 0,
    alreadyPaired: 0,
    moved: [],
    capacityRaised: [],
    pfs: [],
    conflicts: [],
    failed: [],
    programmeFixed: [],
    duplicates: [],
    loginsMoved: [],
    sample: groups.slice(0, 6).map((g) => ({
      group: g.group,
      pf: g.pf,
      mentor: g.mentor.name,
      mentees: g.mentees.map((m) => m.name),
    })),
  };

  const pfNames = [...new Set(groups.map((g) => g.pf).filter(Boolean))];
  const pfCoordinator = new Map(pfNames.map((pf) => [pf, coordinatorFor(pf, opts.programmeId)]));
  summary.pfs = pfNames.map((pf) => ({ name: pf, coordinator: pfCoordinator.get(pf)?.name ?? null }));

  const inYear = (m: Mentorship) => mentorshipCohort(m) === opts.cohort;

  /** The person for this row, with their login opening this year's record. */
  async function resolve(row: GroupRow, pf: string): Promise<Person | null | 'new'> {
    const person = await findOrCreate(row, pf);
    if (apply && person && person !== 'new') {
      const { moved, from } = await moveLoginToYear(person, opts.cohort);
      if (moved) {
        summary.loginsMoved.push({
          name: person.name,
          email: person.email,
          from: from ? roleLabel(from.role) : 'a missing profile',
          to: roleLabel(person.role),
        });
      }
    }
    return person;
  }

  /** The person for this row — found, created, or (in a preview) to be created. */
  async function findOrCreate(row: GroupRow, pf: string): Promise<Person | null | 'new'> {
    const matches = findPerson(row.email, opts.programmeId);
    // With two records for one email, the one they can sign in to, then the
    // one already in this year, then one with a programme.
    const rank = (p: Person) =>
      (opts.withLogin?.has(p.id) ? 4 : 0) + ((p.cohorts ?? []).includes(opts.cohort) ? 2 : 0) + (p.programmeId ? 1 : 0);
    const sameRole = matches.filter((p) => p.role === row.role).sort((a, b) => rank(b) - rank(a));
    const same = sameRole[0];
    if (sameRole.length > 1 && !summary.duplicates.some((d) => d.email === row.email)) {
      summary.duplicates.push({
        email: row.email,
        used: `${same!.name} (${same!.id}${opts.withLogin?.has(same!.id) ? ', has a login' : ''})`,
        others: sameRole.slice(1).map((p) => `${p.name} (${p.id})`),
      });
    }
    // Someone in the other role *this year* is a real clash (one email, one
    // login). Last year's SYP who mentors this year is not: like a form
    // upload, they get a mentor record of their own.
    const other = matches.find((p) => p.role !== row.role && (p.cohorts ?? []).includes(opts.cohort));
    const counter = row.role === 'mentor' ? summary.mentors : summary.mentees;
    const coordinator = pfCoordinator.get(pf);

    if (same) {
      counter.existing++;
      if (!same.programmeId) summary.programmeFixed.push(same.name);
      if (apply) {
        const patch: Partial<Person> = {};
        if (!same.programmeId) patch.programmeId = opts.programmeId;
        if (!(same.cohorts ?? []).includes(opts.cohort)) patch.cohorts = [...(same.cohorts ?? []), opts.cohort];
        if (categoryOf(same) !== opts.category) patch.category = opts.category;
        if (coordinator && same.assignedCoordinatorId !== coordinator.id) patch.assignedCoordinatorId = coordinator.id;
        if (Object.keys(patch).length) {
          await persistUpdate(TABLES.people, { id: same.id }, patch);
          Object.assign(same, patch);
        }
      }
      return same;
    }
    if (other) {
      summary.conflicts.push({
        name: row.name,
        email: row.email,
        problem: `This email belongs to ${other.name}, who is on the platform as ${other.role === 'mentee' ? 'an SYP' : `a ${other.role}`}`,
      });
      return null;
    }
    counter.created++;
    if (!apply) return 'new';
    try {
      return await createPerson({
        name: row.name,
        role: row.role,
        programmeId: opts.programmeId,
        email: row.email,
        title: row.position.slice(0, 120) || undefined,
        location: row.country || undefined,
        stage: row.experience && row.experience !== 'Not given' ? row.experience.slice(0, 60) : undefined,
        interests: row.topics
          .split(/[;,]/)
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 8),
        cohorts: [opts.cohort],
        category: opts.category,
        ...(coordinator ? { assignedCoordinatorId: coordinator.id } : {}),
      });
    } catch (err) {
      counter.created--;
      summary.failed.push({ name: row.name, email: row.email, error: err instanceof Error ? err.message : String(err) });
      return null;
    }
  }

  // How many SYPs each mentor gets this year across every group they lead.
  const groupLoad = new Map<string, number>();
  for (const g of groups) groupLoad.set(g.mentor.email, (groupLoad.get(g.mentor.email) ?? 0) + g.mentees.length);
  const capacityDone = new Set<string>();

  for (const g of groups) {
    const mentor = await resolve(g.mentor, g.pf);
    const mentees = [];
    for (const row of g.mentees) mentees.push({ row, person: await resolve(row, g.pf) });
    if (!mentor) continue;

    // Make room for the whole group: the team decided these, so the mentor's
    // limit follows the sheet rather than refusing the last SYP.
    if (mentor !== 'new' && !capacityDone.has(mentor.id)) {
      capacityDone.add(mentor.id);
      const others = store.mentorships.filter(
        (m) => inYear(m) && m.mentorId === mentor.id && m.status === 'active' && !g.mentees.some((r) => menteeEmail(m) === r.email),
      );
      const needed = activeLoad(mentor.id, others) + (groupLoad.get(g.mentor.email) ?? 0);
      const limit = mentor.capacity ?? 4;
      if (needed > limit) {
        summary.capacityRaised.push({ name: mentor.name, from: limit, to: needed });
        if (apply) {
          await persistUpdate(TABLES.people, { id: mentor.id }, { capacity: needed });
          mentor.capacity = needed;
        }
      }
    } else if (mentor === 'new' && (groupLoad.get(g.mentor.email) ?? 0) > 4) {
      summary.capacityRaised.push({ name: g.mentor.name, from: 4, to: groupLoad.get(g.mentor.email)! });
    }

    for (const { row, person } of mentees) {
      if (!person) continue;
      if (person === 'new' || mentor === 'new') {
        summary.paired++;
        continue;
      }
      const current = getMentorshipsForMentee(person.id)
        // Every pairing this year, as approveMatch counts them: the latest is
        // the one a new pairing replaces.
        .filter(inYear)
        .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())[0];
      if (current?.mentorId === mentor.id) {
        summary.alreadyPaired++;
        continue;
      }
      if (current) {
        const from = store.people.find((p) => p.id === current.mentorId)?.name ?? 'another mentor';
        summary.moved.push({ name: person.name, from, to: mentor.name });
      }
      if (!apply) {
        summary.paired++;
        continue;
      }
      const res = await approveMatch(person.id, mentor.id, Math.round((row.score ?? 0) * 10), {
        decidedBy: opts.decidedBy,
        overrideReason: reasonFor(g.pf, row),
        ...(current ? { reassignFromMentorshipId: current.id } : {}),
      });
      if (res.ok) summary.paired++;
      else {
        if (current) summary.moved.pop();
        summary.failed.push({ name: person.name, email: person.email, error: refusal(res.reason) });
      }
    }
  }
  return summary;
}

function menteeEmail(m: Mentorship) {
  return store.people.find((p) => p.id === m.menteeId)?.email.trim().toLowerCase();
}

function roleLabel(role: Person['role']): string {
  return role === 'mentee' ? 'SYP' : role;
}

function refusal(reason: string): string {
  switch (reason) {
    case 'cross-programme':
      return 'The SYP and mentor are in different programmes';
    case 'cross-category':
      return 'The SYP and mentor are filed under different forms (General / WMW)';
    case 'mentor-at-capacity':
      return 'The mentor has no place left';
    case 'mentee-already-paired':
      return 'The SYP is already paired this year';
    default:
      return 'One of them could not be found';
  }
}
