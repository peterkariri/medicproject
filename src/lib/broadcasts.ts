import { categoryOf, parseCategory, type PersonCategory } from './categories';
import { sendMail, shell, type MailMessage } from './auth/mailer';
import { nextId, store } from './data/store';
import { persistInsert, persistUpdate } from './data/persist';
import { ALL_PROGRAMMES, getPeopleByRole, getPerson } from './db';
import { mentorMentees } from './lms';
import { TABLES } from './supabase';
import type { Broadcast, Person, Role } from './types';
import { escapeHtml } from './validation';

/**
 * Broadcasts, under Messages: one message from one person to a group.
 *
 *   admin        -> mentors, SYPs and/or programme coordinators, all
 *                   programmes, optionally one form (General or WMW)
 *   coordinator  -> the mentors in their own programme
 *   mentor       -> their own SYPs
 *
 * Recipients are worked out when it is sent and kept with it, so someone
 * who joins later does not receive old announcements. Nobody replies to a
 * broadcast: one-to-one threads stay where they are.
 */

/** Who each role may send to. A role missing here sends nothing. */
export const CAN_SEND_TO: Partial<Record<Role, Role[]>> = {
  admin: ['mentor', 'mentee', 'coordinator'],
  coordinator: ['mentor'],
  mentor: ['mentee'],
};

export const LIMITS = { title: 120, body: 5_000 } as const;

export type Outcome<T> = { ok: true; value: T } | { ok: false; status: 400 | 403 | 404; error: string };
const fail = (status: 400 | 403 | 404, error: string): Outcome<never> => ({ ok: false, status, error });

export interface BroadcastDraft {
  audience?: unknown;
  category?: unknown;
  title?: unknown;
  body?: unknown;
  email?: unknown;
}

/** The people a broadcast from `sender` to `audience` would reach. */
export function recipientsFor(sender: Person, audience: Role[], category: PersonCategory | null): Person[] {
  const seen = new Map<string, Person>();
  for (const role of audience) {
    let people: Person[] = [];
    if (sender.role === 'admin') people = getPeopleByRole(ALL_PROGRAMMES, role);
    else if (sender.role === 'coordinator' && role === 'mentor') people = getPeopleByRole(sender.programmeId, 'mentor');
    else if (sender.role === 'mentor' && role === 'mentee') people = mentorMentees(sender.id);
    for (const p of people) {
      if (p.id === sender.id || p.role !== role) continue;
      if (category && categoryOf(p) !== category) continue;
      seen.set(p.id, p);
    }
  }
  return [...seen.values()];
}

/** Validates a draft against what the sender may do; returns its pieces. */
export function checkDraft(sender: Person, draft: BroadcastDraft) {
  const allowed = CAN_SEND_TO[sender.role] ?? [];
  if (allowed.length === 0) return fail(403, 'Your role cannot send broadcasts.');

  const asked = Array.isArray(draft.audience) ? draft.audience : [];
  const audience = [...new Set(asked)].filter((r): r is Role => allowed.includes(r as Role));
  if (audience.length === 0 || audience.length !== new Set(asked).size) {
    return fail(400, `Choose who to send to: ${allowed.map(roleWord).join(', ')}.`);
  }

  // Only admins reach across programmes, so only they narrow by form.
  const category = sender.role === 'admin' ? parseCategory(draft.category) : null;
  if (draft.category && sender.role === 'admin' && !category) return fail(400, 'Unknown form: use general or wmw.');

  const title = typeof draft.title === 'string' ? draft.title.trim() : '';
  const body = typeof draft.body === 'string' ? draft.body.trim() : '';
  if (!title) return fail(400, 'Give the broadcast a title.');
  if (!body) return fail(400, 'Write the message.');
  if (title.length > LIMITS.title) return fail(400, `Keep the title under ${LIMITS.title} characters.`);
  if (body.length > LIMITS.body) return fail(400, `Keep the message under ${LIMITS.body} characters.`);

  return { ok: true as const, value: { audience, category, title, body, email: draft.email === true } };
}

/** Sends a broadcast. Its email copy, if asked for, goes out from {@link sendEmailBatch}. */
export async function createBroadcast(sender: Person, draft: BroadcastDraft): Promise<Outcome<Broadcast>> {
  const checked = checkDraft(sender, draft);
  if (!checked.ok) return checked;
  const { audience, category, title, body, email } = checked.value;

  const recipients = recipientsFor(sender, audience, category);
  if (recipients.length === 0) return fail(400, 'Nobody is in that group yet, so there is no one to send to.');

  const broadcast: Broadcast = {
    id: nextId('bc'),
    authorId: sender.id,
    authorRole: sender.role,
    audience,
    category,
    title,
    body,
    recipientIds: recipients.map((p) => p.id),
    readBy: [],
    emailWanted: email,
    emailedIds: [],
    createdAt: new Date().toISOString(),
  };
  store.broadcasts.unshift(broadcast);
  await persistInsert(TABLES.broadcasts, broadcast);
  return { ok: true, value: broadcast };
}

export const getBroadcast = (id: string) => store.broadcasts.find((b) => b.id === id);

/** Marks it read for this person, if it was sent to them. */
export async function markRead(b: Broadcast, personId: string): Promise<boolean> {
  if (!b.recipientIds.includes(personId)) return false;
  if (b.readBy.includes(personId)) return true;
  b.readBy = [...b.readBy, personId];
  await persistUpdate(TABLES.broadcasts, { id: b.id }, { readBy: b.readBy });
  return true;
}

/* -------------------------------------------------------------------------- */
/* Views                                                                       */
/* -------------------------------------------------------------------------- */

const ROLE_WORDS: Partial<Record<Role, string>> = {
  mentor: 'Mentors',
  mentee: 'SYPs',
  coordinator: 'Programme coordinators',
};
export const roleWord = (r: Role) => ROLE_WORDS[r] ?? r;

export function audienceLabel(b: Pick<Broadcast, 'audience' | 'category' | 'authorRole'>): string {
  const who = b.authorRole === 'mentor' ? 'My SYPs' : b.audience.map(roleWord).join(', ');
  return b.category ? `${who} (${b.category === 'wmw' ? 'WMW' : 'General'})` : who;
}

export interface InboxItem {
  id: string;
  title: string;
  body: string;
  from: string;
  fromRole: Role;
  createdAt: string;
  read: boolean;
}

export interface SentItem {
  id: string;
  title: string;
  body: string;
  to: string;
  recipients: number;
  read: number;
  emailWanted: boolean;
  emailsOwed: number;
  createdAt: string;
}

export function inboxFor(personId: string): InboxItem[] {
  return store.broadcasts
    .filter((b) => b.recipientIds.includes(personId))
    .map((b) => ({
      id: b.id,
      title: b.title,
      body: b.body,
      from: (b.authorId && getPerson(b.authorId)?.name) || 'Programme team',
      fromRole: b.authorRole,
      createdAt: b.createdAt,
      read: b.readBy.includes(personId),
    }));
}

export function sentBy(personId: string): SentItem[] {
  return store.broadcasts
    .filter((b) => b.authorId === personId)
    .map((b) => ({
      id: b.id,
      title: b.title,
      body: b.body,
      to: audienceLabel(b),
      recipients: b.recipientIds.length,
      read: b.readBy.length,
      emailWanted: b.emailWanted,
      emailsOwed: b.emailWanted ? emailQueue(b).length : 0,
      createdAt: b.createdAt,
    }));
}

/** What a sender's composer offers, with a live count for each choice. */
export function composerFor(sender: Person) {
  const allowed = CAN_SEND_TO[sender.role] ?? [];
  return {
    audiences: allowed.map((role) => ({
      role,
      label: sender.role === 'mentor' ? 'My SYPs' : roleWord(role),
      count: recipientsFor(sender, [role], null).length,
      general: sender.role === 'admin' ? recipientsFor(sender, [role], 'general').length : null,
      wmw: sender.role === 'admin' ? recipientsFor(sender, [role], 'wmw').length : null,
    })),
    canNarrow: sender.role === 'admin',
  };
}

/* -------------------------------------------------------------------------- */
/* Email copy                                                                  */
/* -------------------------------------------------------------------------- */

const PAUSE_MS = 600;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Recipients still owed the email copy, with an address to send it to. */
function emailQueue(b: Broadcast): Person[] {
  const done = new Set(b.emailedIds);
  return b.recipientIds
    .filter((id) => !done.has(id))
    .map((id) => getPerson(id))
    .filter((p): p is Person => Boolean(p?.email));
}

export function broadcastEmail(b: Broadcast, to: Person, origin: string): MailMessage {
  const from = (b.authorId && getPerson(b.authorId)?.name) || 'The programme team';
  const paragraphs = b.body
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 16px;font-size:15px;line-height:24px;color:#1b1b1d">${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
  return {
    to: to.email,
    subject: b.title,
    text: `${b.body}\n\n— ${from}\n\nAlso under Messages: ${origin}/messages`,
    html: shell(
      b.title,
      `${paragraphs}<p style="margin:0 0 16px;font-size:14px;color:#45464d">— ${escapeHtml(from)}</p>
       <p style="margin:0;font-size:14px"><a href="${origin}/messages" style="color:#0f172a">Open Messages</a></p>`,
      `You are getting this because you are part of the Global Health Mentorships programme.`,
    ),
  };
}

/**
 * Sends the next few email copies, then stops, so one request never runs long
 * enough for the proxy to cut it off. The sender's page calls again until
 * nothing remains. `skip` holds addresses that failed this round.
 */
export async function sendEmailBatch(b: Broadcast, origin: string, skip: string[] = [], limit = 15) {
  const skipped = new Set(skip);
  const queue = emailQueue(b).filter((p) => !skipped.has(p.id));
  const batch = queue.slice(0, Math.max(1, Math.min(limit, 40)));
  const failed: { personId: string; name: string }[] = [];
  let sent = 0;
  for (const [i, person] of batch.entries()) {
    if (i > 0) await pause(PAUSE_MS);
    const delivery = await sendMail(broadcastEmail(b, person, origin));
    if (!delivery.delivered) {
      failed.push({ personId: person.id, name: person.name });
      continue;
    }
    b.emailedIds = [...b.emailedIds, person.id];
    sent += 1;
  }
  if (sent) await persistUpdate(TABLES.broadcasts, { id: b.id }, { emailedIds: b.emailedIds });
  return { sent, failed, remaining: queue.length - batch.length };
}
