import { createHash } from 'node:crypto';
import { randomId } from './auth/crypto';
import { inviteEmail, mailTransport, sendMail, shell, type MailMessage } from './auth/mailer';
import { getUser, getUsers } from './auth/store';
import { COHORT, longDate } from './calendar';
import { categoryLabel, categoryOf, type PersonCategory } from './categories';
import { mentorshipCohort } from './cohorts';
import { store } from './data/store';
import { createInvite, inviteStatus, isInviteRole } from './invites';
import { SITE } from './site';
import { assertOk, supabase, TABLES } from './supabase';
import type { Invite, Meeting, Mentorship, Person } from './types';
import { escapeHtml } from './validation';

/**
 * The letters a mentorship year sends, by programme (General or Women
 * Mentoring Women):
 *
 *   invite  "You've been selected": the link to set their own password.
 *   match   Who they are paired with. A mentor gets one letter listing all of
 *           their SYPs; an SYP gets their mentor, the sessions the mentor has
 *           already put on the platform, and the programme's meeting dates.
 *
 * Each person gets each letter once — `mail_log` remembers who has had it,
 * so the admin can press Send again after adding people. A mentor who gains
 * another SYP gets a new match letter, because the list it carries changed.
 */

export type LetterKind = 'invite' | 'match';
export type LetterRole = 'mentor' | 'mentee';

export interface LetterAudience {
  cohort: string;
  category: PersonCategory;
}

interface Pending {
  person: Person;
  ref: string;
  /** Match letters only: the pairings the letter is about. */
  pairings?: Mentorship[];
}

export class MailLogMissingError extends Error {
  constructor() {
    super(
      'The letters log table is missing. Run 20261219190000_add_mail_log.sql in the Supabase SQL editor, then try again.',
    );
  }
}

/* -------------------------------------------------------------------------- */
/* The log of what was sent                                                    */
/* -------------------------------------------------------------------------- */

interface MailLogRow {
  id: string;
  personId: string;
  kind: LetterKind;
  ref: string;
  cohort: string | null;
  email: string;
  sentAt: string;
}

/** Without Supabase (local runs, tests) the log lives for the server's lifetime. */
const memoryLog: MailLogRow[] = [];

const isMissingTable = (message: string) =>
  /mail_log/.test(message) && /(does not exist|could not find|schema cache|PGRST205)/i.test(message);

async function sentKeys(kind: LetterKind, personIds: string[]): Promise<Set<string>> {
  const key = (r: { personId: string; ref: string }) => `${r.personId}|${r.ref}`;
  if (!supabase) {
    return new Set(memoryLog.filter((r) => r.kind === kind && personIds.includes(r.personId)).map(key));
  }
  const keys = new Set<string>();
  for (let i = 0; i < personIds.length; i += 200) {
    const { data, error } = await supabase
      .from(TABLES.mailLog)
      .select('personId, ref')
      .eq('kind', kind)
      .in('personId', personIds.slice(i, i + 200));
    if (error && isMissingTable(error.message)) throw new MailLogMissingError();
    assertOk(TABLES.mailLog, error);
    for (const row of (data ?? []) as { personId: string; ref: string }[]) keys.add(key(row));
  }
  return keys;
}

async function logSent(row: Omit<MailLogRow, 'id' | 'sentAt'>): Promise<void> {
  const full: MailLogRow = { ...row, id: randomId('mail'), sentAt: new Date().toISOString() };
  if (!supabase) {
    memoryLog.push(full);
    return;
  }
  const { error } = await supabase.from(TABLES.mailLog).upsert(full, { onConflict: 'kind,personId,ref', ignoreDuplicates: true });
  if (error && isMissingTable(error.message)) throw new MailLogMissingError();
  assertOk(TABLES.mailLog, error);
}

/**
 * Records an invite that went out some other way (the upload sends one to each
 * new person), so the Send button doesn't send them a second. Never throws:
 * the upload has already succeeded by the time this runs.
 */
export async function recordInviteSent(person: Person, cohort: string): Promise<void> {
  try {
    await logSent({ personId: person.id, kind: 'invite', ref: `year:${cohort}`, cohort, email: person.email });
  } catch (err) {
    console.warn(`[letters] could not record the invite sent to ${person.email}:`, err instanceof Error ? err.message : err);
  }
}

/** When each person was last sent an invite letter, for the admin's people list. */
export async function inviteSentTimes(): Promise<Map<string, string>> {
  const rows: { personId: string; sentAt: string }[] = supabase
    ? await (async () => {
        const { data, error } = await supabase!.from(TABLES.mailLog).select('personId, sentAt').eq('kind', 'invite').limit(20_000);
        if (error && isMissingTable(error.message)) return [];
        assertOk(TABLES.mailLog, error);
        return (data ?? []) as { personId: string; sentAt: string }[];
      })()
    : memoryLog.filter((r) => r.kind === 'invite');
  const times = new Map<string, string>();
  for (const r of rows) if (!times.has(r.personId) || times.get(r.personId)! < r.sentAt) times.set(r.personId, r.sentAt);
  return times;
}

/** Forgets a deleted person's letters. */
export async function forgetLetters(personId: string): Promise<void> {
  for (let i = memoryLog.length - 1; i >= 0; i--) if (memoryLog[i].personId === personId) memoryLog.splice(i, 1);
  if (!supabase) return;
  const { error } = await supabase.from(TABLES.mailLog).delete().eq('personId', personId);
  if (error && !isMissingTable(error.message)) assertOk(TABLES.mailLog, error);
}

/**
 * Sends one person their invite now, whether or not they had one before —
 * the admin's "Send invite" on the people list. Reuses their still-valid
 * link, otherwise makes a new one. Mentors and SYPs get the selection letter
 * for their latest year; anyone else the plain activation email.
 */
export async function sendInviteNow(
  person: Person,
  origin: string,
  createdBy: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (person.blockedAt) return { ok: false, error: 'Blocked — unblock them first' };
  if (!person.email.includes('@')) return { ok: false, error: 'No email address' };
  if (!isInviteRole(person.role)) return { ok: false, error: 'Admins and institutions are added with “Add person” instead' };
  if ((await accountHolders()).has(person.id)) {
    return { ok: false, error: 'Already has an account — they can use “Forgot password?” to get back in' };
  }
  try {
    const url = await activationUrl(person, origin, createdBy);
    const cohort = person.cohorts?.at(-1);
    const isParticipant = person.role === 'mentor' || person.role === 'mentee';
    const message =
      cohort && isParticipant
        ? inviteLetter(person, { cohort, category: categoryOf(person) }, url)
        : inviteEmail({ to: person.email, name: person.name, role: person.role, claimUrl: url });
    const delivery = await sendMail(message);
    if (!delivery.delivered) return { ok: false, error: delivery.error ?? 'Not delivered' };
    if (cohort && isParticipant) await recordInviteSent(person, cohort);
    else await recordInviteSent(person, 'staff');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/** Test hook: forget what the in-memory log has seen. */
export function resetMemoryMailLog() {
  memoryLog.length = 0;
}

/* -------------------------------------------------------------------------- */
/* Who is owed which letter                                                    */
/* -------------------------------------------------------------------------- */

const inYear = (p: Person, a: LetterAudience) => (p.cohorts ?? []).includes(a.cohort);

function peopleOf(role: LetterRole, a: LetterAudience): Person[] {
  return store.people.filter(
    (p) => p.role === role && !p.blockedAt && inYear(p, a) && categoryOf(p) === a.category && p.email.includes('@'),
  );
}

/** This year's live pairings in this programme. */
function pairingsOf(a: LetterAudience): Mentorship[] {
  return store.mentorships.filter((m) => {
    if (m.status === 'completed') return false;
    if (mentorshipCohort(m) !== a.cohort) return false;
    const mentee = store.people.find((p) => p.id === m.menteeId);
    return !!mentee && categoryOf(mentee) === a.category;
  });
}

/** A mentor's letter is about this exact set of SYPs; a new SYP makes it a new letter. */
const mentorRef = (cohort: string, pairings: Mentorship[]) =>
  `mentees:${cohort}:${createHash('sha256')
    .update(pairings.map((m) => m.menteeId).sort().join(','))
    .digest('base64url')
    .slice(0, 16)}`;

function candidates(kind: LetterKind, role: LetterRole, a: LetterAudience): Pending[] {
  if (kind === 'invite') {
    return peopleOf(role, a).map((person) => ({ person, ref: `year:${a.cohort}` }));
  }
  const pairings = pairingsOf(a);
  if (role === 'mentee') {
    return pairings.flatMap((m) => {
      const person = store.people.find((p) => p.id === m.menteeId);
      return person?.email.includes('@') && !person.blockedAt ? [{ person, ref: `pairing:${m.id}`, pairings: [m] }] : [];
    });
  }
  const byMentor = new Map<string, Mentorship[]>();
  for (const m of pairings) byMentor.set(m.mentorId, [...(byMentor.get(m.mentorId) ?? []), m]);
  return [...byMentor].flatMap(([mentorId, own]) => {
    const person = store.people.find((p) => p.id === mentorId);
    return person?.email.includes('@') && !person.blockedAt ? [{ person, ref: mentorRef(a.cohort, own), pairings: own }] : [];
  });
}

async function accountHolders(): Promise<Set<string>> {
  return new Set((await getUsers()).map((u) => u.personId));
}

export interface LetterCounts {
  /** Everyone this letter is for. */
  total: number;
  /** Already sent. */
  sent: number;
  /** Invites only: already have an account, so need no invite. */
  active: number;
  /** Still to send. */
  toSend: number;
}

export interface LetterStatus {
  transport: ReturnType<typeof mailTransport>;
  invite: Record<LetterRole, LetterCounts>;
  match: Record<LetterRole, LetterCounts>;
}

async function pendingFor(kind: LetterKind, role: LetterRole, a: LetterAudience, holders: Set<string>) {
  const all = candidates(kind, role, a);
  const sent = await sentKeys(kind, all.map((c) => c.person.id));
  const wasSent = (c: Pending) => sent.has(`${c.person.id}|${c.ref}`);
  const active = kind === 'invite' ? all.filter((c) => holders.has(c.person.id)) : [];
  const pending = all.filter((c) => !wasSent(c) && !(kind === 'invite' && holders.has(c.person.id)));
  return {
    pending,
    counts: { total: all.length, sent: all.filter(wasSent).length, active: active.length, toSend: pending.length },
  };
}

export async function letterStatus(a: LetterAudience): Promise<LetterStatus> {
  const holders = await accountHolders();
  const count = async (kind: LetterKind, role: LetterRole) => (await pendingFor(kind, role, a, holders)).counts;
  return {
    transport: mailTransport(),
    invite: { mentor: await count('invite', 'mentor'), mentee: await count('invite', 'mentee') },
    match: { mentor: await count('match', 'mentor'), mentee: await count('match', 'mentee') },
  };
}

/* -------------------------------------------------------------------------- */
/* Sending                                                                     */
/* -------------------------------------------------------------------------- */

export interface SendResult {
  sent: number;
  failed: { personId: string; name: string; email: string; error: string }[];
  /** Still to send after this round, not counting the ones skipped. */
  remaining: number;
}

/** Resend allows a couple of requests a second; stay under it. */
const PAUSE_MS = 600;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Sends up to `limit` of the letters still owed, then stops, so one request
 * never runs long enough for the proxy in front of the app to cut it off.
 * The admin's page calls again until nothing remains. `skip` holds the people
 * whose letter failed in an earlier round, so one bad address doesn't stop
 * everyone behind it.
 */
export async function sendLetters(input: {
  kind: LetterKind;
  role: LetterRole;
  audience: LetterAudience;
  origin: string;
  createdBy: string;
  limit?: number;
  skip?: string[];
}): Promise<SendResult> {
  const holders = await accountHolders();
  const { pending } = await pendingFor(input.kind, input.role, input.audience, holders);
  const skip = new Set(input.skip ?? []);
  const queue = pending.filter((c) => !skip.has(c.person.id));
  const batch = queue.slice(0, Math.max(1, Math.min(input.limit ?? 15, 40)));

  const result: SendResult = { sent: 0, failed: [], remaining: queue.length - batch.length };
  for (const [i, item] of batch.entries()) {
    if (i > 0) await pause(PAUSE_MS);
    const { person } = item;
    try {
      const link = holders.has(person.id)
        ? { url: `${input.origin}/login`, activate: false }
        : { url: await activationUrl(person, input.origin, input.createdBy), activate: true };

      const message =
        input.kind === 'invite'
          ? inviteLetter(person, input.audience, link.url)
          : input.role === 'mentor'
            ? mentorMatchLetter(person, item.pairings ?? [], input.audience, link)
            : menteeMatchLetter(person, item.pairings?.[0], input.audience, link);

      const delivery = await sendMail(message);
      if (!delivery.delivered) {
        result.failed.push({ personId: person.id, name: person.name, email: person.email, error: delivery.error ?? 'Not delivered' });
        continue;
      }
      await logSent({ personId: person.id, kind: input.kind, ref: item.ref, cohort: input.audience.cohort, email: person.email });
      // A match letter carrying the activation link is their invite too.
      if (input.kind === 'match' && link.activate) {
        await logSent({ personId: person.id, kind: 'invite', ref: `year:${input.audience.cohort}`, cohort: input.audience.cohort, email: person.email });
      }
      result.sent++;
    } catch (err) {
      if (err instanceof MailLogMissingError) throw err;
      result.failed.push({ personId: person.id, name: person.name, email: person.email, error: err instanceof Error ? err.message : String(err) });
    }
  }
  return result;
}

/** Their still-usable invite link, or a new one. */
async function activationUrl(person: Person, origin: string, createdBy: string): Promise<string> {
  const existing = await latestInvite(person.id);
  if (existing && inviteStatus(existing) === 'pending') return `${origin}/claim-account?code=${existing.code}`;
  const programmeId = person.programmeId || (await programmeOfAccount(createdBy));
  if (!programmeId) throw new Error('They have no programme on their profile, and neither does your account');
  if (!person.programmeId) await adoptProgramme(person, programmeId);
  const { invite, persisted, error } = await createInvite({
    personId: person.id,
    programmeId,
    email: person.email,
    role: isInviteRole(person.role) ? person.role : 'mentee',
    createdBy,
  });
  if (!persisted) throw new Error(`Could not save their activation link (${error ?? 'unknown error'})`);
  return `${origin}/claim-account?code=${invite.code}`;
}

/** The programme of the admin sending the letter — the default for anyone saved without one. */
async function programmeOfAccount(userId: string): Promise<string | null> {
  const user = await getUser(userId);
  const person = user ? store.people.find((p) => p.id === user.personId) : undefined;
  return person?.programmeId || null;
}

/**
 * Some older rows were saved before people had a programme. The invite table
 * insists on one, so such a person is given the sender's, and keeps it — the
 * same programme every upload since has used.
 */
async function adoptProgramme(person: Person, programmeId: string): Promise<void> {
  if (supabase) {
    const { error } = await supabase.from(TABLES.people).update({ programmeId }).eq('id', person.id);
    assertOk(TABLES.people, error);
  }
  person.programmeId = programmeId;
}

async function latestInvite(personId: string): Promise<Invite | null> {
  if (!supabase) {
    return store.invites.filter((i) => i.personId === personId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
  }
  const { data, error } = await supabase
    .from(TABLES.invites)
    .select('*')
    .eq('personId', personId)
    .order('createdAt', { ascending: false })
    .limit(1);
  assertOk(TABLES.invites, error);
  return ((data ?? [])[0] as Invite) ?? null;
}

/* -------------------------------------------------------------------------- */
/* The letters                                                                 */
/* -------------------------------------------------------------------------- */

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;
const roleWord = (role: LetterRole) => (role === 'mentor' ? 'mentor' : 'mentee (SYP)');

/** What each programme says about itself at the top of a letter. */
function programmeLine(category: PersonCategory, cohort: string): string {
  return category === 'wmw'
    ? `the ${cohort} cohort of Women Mentoring Women, the ${SITE.name} programme that pairs women in global health with women further along the same path`
    : `the ${cohort} cohort of the ${SITE.name} general programme`;
}

const P = (html: string) => `<p style="margin:0 0 16px;font-size:15px;line-height:24px;color:#45464d">${html}</p>`;
const H = (text: string) =>
  `<p style="margin:24px 0 8px;font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#0f172a">${escapeHtml(text)}</p>`;
const BUTTON = (href: string, label: string) =>
  `<p style="margin:8px 0 24px"><a href="${escapeHtml(href)}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:999px;font-size:14px;font-weight:600">${escapeHtml(label)}</a></p>`;
const LIST = (items: string[]) =>
  `<ul style="margin:0 0 16px;padding-left:20px;font-size:14px;line-height:22px;color:#45464d">${items.map((i) => `<li style="margin:0 0 6px">${i}</li>`).join('')}</ul>`;

const FOOTER = `You are receiving this because you applied to ${SITE.name}. Questions? Reply to this email or write to ${SITE.contactEmail}.`;

/** The programme's own meetings, from the admin-editable calendar. */
function programmeDates(): { text: string[]; html: string[] } {
  const cal = COHORT;
  const lines = cal.meetings.map((m) => `${longDate(m.date)}${m.note ? ` — ${m.note}` : ''}`);
  return {
    text: [
      `Mentorship runs from ${longDate(cal.starts)} to ${longDate(cal.ends)}.`,
      cal.meetingRule,
      `Programme meetings (${cal.meetingTime}):`,
      ...lines.map((l) => `  • ${l}`),
    ],
    html: [
      P(
        `The mentorship runs from <strong>${escapeHtml(longDate(cal.starts))}</strong> to <strong>${escapeHtml(longDate(cal.ends))}</strong>. ${escapeHtml(cal.meetingRule)}`,
      ),
      LIST(lines.map((l) => `${escapeHtml(l)}, ${escapeHtml(cal.meetingTime)}`)),
    ],
  };
}

function signInSteps(link: { url: string; activate: boolean }): { text: string; html: string } {
  if (link.activate) {
    const text =
      'Activate your account: open the link below and choose your own password. Each time you sign in we email you a 6-digit code to confirm it is you. The link works once and expires in 14 days.';
    return { text: `${text}\n\n${link.url}`, html: P(escapeHtml(text)) + BUTTON(link.url, 'Activate your account') };
  }
  const text = 'Sign in with your email and password. Forgot it? Use “Forgot password?” on the sign-in page to set a new one.';
  return { text: `${text}\n\n${link.url}`, html: P(escapeHtml(text)) + BUTTON(link.url, 'Sign in') };
}

export function inviteLetter(person: Person, a: LetterAudience, claimUrl: string): MailMessage {
  const role = person.role === 'mentor' ? 'mentor' : 'mentee';
  const heading = `${firstName(person.name)}, welcome to ${a.category === 'wmw' ? 'Women Mentoring Women' : SITE.name} ${a.cohort}`;
  const intro = `Congratulations — you have been selected as a ${roleWord(role)} in ${programmeLine(a.category, a.cohort)}.`;
  const next =
    role === 'mentor'
      ? 'Once matching is done we will email you the SYPs you have been paired with. On the platform you can then share your availability by scheduling sessions with them, and they will see each one on their dashboard.'
      : 'Once matching is done we will email you the mentor you have been paired with. Your mentor’s session times will appear on your dashboard as soon as they schedule them.';
  const steps = signInSteps({ url: claimUrl, activate: true });
  const dates = programmeDates();
  return {
    to: person.email,
    subject: `You've been selected as a ${role === 'mentor' ? 'mentor' : 'mentee'} — ${categoryLabel(a.category)} ${a.cohort}`,
    text: [heading, '', intro, '', steps.text, '', next, '', ...dates.text, '', FOOTER].join('\n'),
    html: shell(heading, P(escapeHtml(intro)) + steps.html + P(escapeHtml(next)) + H('Key dates') + dates.html.join(''), FOOTER),
  };
}

const institutionOf = (p: Person) => store.institutions.find((i) => i.id === p.institutionId)?.name ?? '';
const describe = (p: Person) =>
  [p.title, p.specialty, institutionOf(p), p.location].map((x) => (x ?? '').trim()).filter((x) => x && x !== '—').join(' · ');

/** "Sun 27 Dec 2026, 14:00 UTC · 45 min · video" */
function sessionLine(m: Meeting): string {
  const when = new Date(m.startsAt).toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  });
  return `${m.title} — ${when} UTC · ${m.durationMin} min · ${m.modality === 'video' ? 'video' : 'in person'}`;
}

const upcomingSessions = (mentorshipId: string) =>
  store.meetings
    .filter((m) => m.mentorshipId === mentorshipId && m.status === 'scheduled' && new Date(m.startsAt).getTime() > Date.now())
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

export function mentorMatchLetter(
  mentor: Person,
  pairings: Mentorship[],
  a: LetterAudience,
  link: { url: string; activate: boolean },
): MailMessage {
  const mentees = pairings.map((m) => store.people.find((p) => p.id === m.menteeId)).filter((p): p is Person => !!p);
  const n = mentees.length;
  const heading = `${firstName(mentor.name)}, meet your ${n === 1 ? 'mentee' : `${n} mentees`}`;
  const intro = `You have been matched in ${programmeLine(a.category, a.cohort)}. ${
    n === 1 ? 'Here is the SYP you will be mentoring' : 'Here are the SYPs you will be mentoring'
  }:`;
  const rows = mentees.map((p) => ({
    text: `${p.name} <${p.email}>${describe(p) ? ` — ${describe(p)}` : ''}`,
    html: `<strong>${escapeHtml(p.name)}</strong> — <a href="mailto:${escapeHtml(p.email)}" style="color:#0f172a">${escapeHtml(p.email)}</a>${
      describe(p) ? `<br><span style="color:#64748b">${escapeHtml(describe(p))}</span>` : ''
    }`,
  }));
  const next =
    'Please introduce yourself in the first week. On the platform, open each pairing’s workspace and schedule your sessions: every session you schedule shows on your mentee’s dashboard with a calendar invite and the joining link, so that is how you share your availability.';
  const steps = signInSteps(link);
  const dates = programmeDates();
  return {
    to: mentor.email,
    subject: `Your ${a.cohort} ${n === 1 ? 'mentee' : 'mentees'} — ${categoryLabel(a.category)}`,
    text: [heading, '', intro, ...rows.map((r) => `  • ${r.text}`), '', next, '', steps.text, '', ...dates.text, '', FOOTER].join('\n'),
    html: shell(
      heading,
      P(escapeHtml(intro)) + LIST(rows.map((r) => r.html)) + P(escapeHtml(next)) + steps.html + H('Programme dates') + dates.html.join(''),
      FOOTER,
    ),
  };
}

export function menteeMatchLetter(
  mentee: Person,
  pairing: Mentorship | undefined,
  a: LetterAudience,
  link: { url: string; activate: boolean },
): MailMessage {
  const mentor = pairing ? store.people.find((p) => p.id === pairing.mentorId) : undefined;
  const mentorName = mentor?.name ?? 'your mentor';
  const heading = `${firstName(mentee.name)}, meet your mentor`;
  const intro = `You have been matched in ${programmeLine(a.category, a.cohort)}. Your mentor is:`;
  const who = mentor
    ? {
        text: `${mentor.name} <${mentor.email}>${describe(mentor) ? ` — ${describe(mentor)}` : ''}`,
        html: `<strong>${escapeHtml(mentor.name)}</strong> — <a href="mailto:${escapeHtml(mentor.email)}" style="color:#0f172a">${escapeHtml(mentor.email)}</a>${
          describe(mentor) ? `<br><span style="color:#64748b">${escapeHtml(describe(mentor))}</span>` : ''
        }`,
      }
    : { text: mentorName, html: escapeHtml(mentorName) };

  const sessions = pairing ? upcomingSessions(pairing.id) : [];
  const schedule = sessions.length
    ? {
        text: [`Sessions ${mentorName} has scheduled with you:`, ...sessions.map((s) => `  • ${sessionLine(s)}`)],
        html: P(`Sessions ${escapeHtml(mentorName)} has scheduled with you:`) + LIST(sessions.map((s) => escapeHtml(sessionLine(s)))),
      }
    : {
        text: [`${mentorName} will share session times on the platform. Each one appears on your dashboard, in your local time, with a calendar invite.`],
        html: P(`${escapeHtml(mentorName)} will share session times on the platform. Each one appears on your dashboard, in your local time, with a calendar invite.`),
      };
  const steps = signInSteps(link);
  const dates = programmeDates();
  return {
    to: mentee.email,
    subject: `Meet your mentor — ${categoryLabel(a.category)} ${a.cohort}`,
    text: [heading, '', intro, `  • ${who.text}`, '', ...schedule.text, '', steps.text, '', ...dates.text, '', FOOTER].join('\n'),
    html: shell(
      heading,
      P(escapeHtml(intro)) + LIST([who.html]) + H('Your schedule') + schedule.html + steps.html + H('Programme dates') + dates.html.join(''),
      FOOTER,
    ),
  };
}
