import { deleteUser, getUsers, revokeSessionsForUser } from './auth/store';
import { categoryOf, type PersonCategory } from './categories';
import { mentorshipCohort } from './cohorts';
import { store } from './data/store';
import { forgetLetters, inviteSentTimes } from './letters';
import { assertOk, supabase, TABLES } from './supabase';
import type { Role } from './types';

/**
 * The admin's people list: everyone on the platform in every year and
 * programme, with where their account stands, and the actions on them —
 * block, unblock, delete. (Sending invites lives in `letters.ts`.)
 */

export type AccountState = 'active' | 'unverified' | 'locked' | 'invited' | 'none';

export interface PersonRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Mentors and SYPs only. */
  category: PersonCategory | null;
  cohorts: string[];
  account: AccountState;
  blocked: boolean;
  lastLoginAt: string | null;
  /** When an invite letter last went out, if one did. */
  invitedAt: string | null;
  /** Pairings they are in, any year — what deleting them also removes. */
  pairings: number;
  /** Their latest year's pairing partner(s), for the list. */
  pairedWith: string[];
}

export async function peopleRows(): Promise<PersonRow[]> {
  const [users, sent] = await Promise.all([getUsers(), inviteSentTimes()]);
  const userOf = new Map(users.map((u) => [u.personId, u]));
  const nameOf = new Map(store.people.map((p) => [p.id, p.name]));

  return store.people
    .map((p): PersonRow => {
      const user = userOf.get(p.id);
      const own = store.mentorships.filter((m) => m.mentorId === p.id || m.menteeId === p.id);
      const latest = p.cohorts?.at(-1) ?? null;
      const current = own.filter((m) => m.status !== 'completed' && (!latest || mentorshipCohort(m) === latest));
      const participant = p.role === 'mentor' || p.role === 'mentee';
      return {
        id: p.id,
        name: p.name,
        email: p.email,
        role: p.role,
        category: participant ? categoryOf(p) : null,
        cohorts: p.cohorts ?? [],
        account: user
          ? user.status === 'locked'
            ? 'locked'
            : user.status === 'active' && user.emailVerified
              ? 'active'
              : 'unverified'
          : // Only once the letter actually went out: an upload makes a link even when email fails.
            sent.has(p.id)
            ? 'invited'
            : 'none',
        blocked: !!p.blockedAt,
        lastLoginAt: user?.lastLoginAt ?? null,
        invitedAt: sent.get(p.id) ?? null,
        pairings: own.length,
        pairedWith: current
          .map((m) => nameOf.get(m.mentorId === p.id ? m.menteeId : m.mentorId))
          .filter((n): n is string => !!n),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export class BlockColumnMissingError extends Error {
  constructor() {
    super('Blocking needs one database change. Run 20261219200000_people_blocked.sql in the Supabase SQL editor, then try again.');
  }
}

/** Blocks or unblocks one person. Blocking ends their sessions and cancels their open invite links. */
export async function setBlocked(personId: string, blocked: boolean): Promise<void> {
  const person = store.people.find((p) => p.id === personId);
  if (!person) throw new Error('No such person');
  const blockedAt = blocked ? new Date().toISOString() : null;

  if (supabase) {
    const { error } = await supabase.from(TABLES.people).update({ blockedAt }).eq('id', personId);
    if (error && /blockedAt/.test(error.message)) throw new BlockColumnMissingError();
    assertOk(TABLES.people, error);
  }
  person.blockedAt = blockedAt;
  if (!blocked) return;

  const user = (await getUsers()).find((u) => u.personId === personId);
  if (user) await revokeSessionsForUser(user.id);

  const revokedAt = new Date().toISOString();
  for (const i of store.invites) if (i.personId === personId && !i.acceptedAt && !i.revokedAt) i.revokedAt = revokedAt;
  if (supabase) {
    const { error } = await supabase
      .from(TABLES.invites)
      .update({ revokedAt })
      .eq('personId', personId)
      .is('acceptedAt', null)
      .is('revokedAt', null);
    assertOk(TABLES.invites, error);
  }
}

/**
 * Deletes a person for good: their login, invites, letters log, and every
 * pairing they are in — with its sessions, notes and messages (the database
 * cascades from the person row). The SYPs of a deleted mentor become
 * unpaired and can be matched again.
 */
export async function deletePerson(personId: string): Promise<void> {
  const person = store.people.find((p) => p.id === personId);
  if (!person) throw new Error('No such person');

  const user = (await getUsers()).find((u) => u.personId === personId);
  if (user) await revokeSessionsForUser(user.id);

  if (supabase) {
    const { error } = await supabase.from(TABLES.people).delete().eq('id', personId);
    assertOk(TABLES.people, error);
  } else if (user) {
    await deleteUser(user.id);
  }
  await forgetLetters(personId);

  // The same, in this request's working set.
  const pairings = new Set(
    store.mentorships.filter((m) => m.mentorId === personId || m.menteeId === personId).map((m) => m.id),
  );
  store.mentorships = store.mentorships.filter((m) => !pairings.has(m.id));
  store.meetings = store.meetings.filter((m) => !pairings.has(m.mentorshipId));
  store.invites = store.invites.filter((i) => i.personId !== personId);
  store.people = store.people.filter((p) => p.id !== personId);
  for (const p of store.people) if (p.assignedCoordinatorId === personId) p.assignedCoordinatorId = undefined;
}
