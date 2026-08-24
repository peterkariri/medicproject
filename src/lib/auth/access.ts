import { getMentorship } from '../db';
import type { Mentorship, Role } from '../types';
import { can } from './policy';

/**
 * Object-level authorization.
 *
 * Role permissions (`can()`) answer "may this *kind* of user do this *kind* of
 * thing". They say nothing about *which* records are theirs — so on their own
 * they let any signed-in mentee read any other pairing's private thread simply
 * by guessing an id. Every route that takes a mentorship, workspace or message
 * id therefore has to come through here as well.
 *
 * Two distinct levels, because programme oversight is not the same right as
 * being in the room:
 *
 *   `participant` — the mentor or the mentee of that pairing. Required for
 *                   anything private: message bodies, shared notes, agenda,
 *                   action items, opening a call.
 *   `oversight`   — a coordinator, institution lead or admin. Sees pairing
 *                   *metadata* (health, cadence, risk) so at-risk pairs can be
 *                   triaged, but never the private content above.
 *
 * A coordinator does not need to read a resident's private messages to notice
 * that a pairing has gone quiet, so they do not get to.
 */

export type AccessLevel = 'participant' | 'oversight' | 'none';

/** Someone who is signed in — the subset of AuthContext this module needs. */
export interface Principal {
  role: Role;
  user: { id: string; programmeId: string };
}

export function isParticipant(mentorship: Mentorship, personId: string): boolean {
  return mentorship.mentorId === personId || mentorship.menteeId === personId;
}

/**
 * How much of `mentorship` this principal may see.
 *
 * Oversight is a programme-staff right, not a platform-wide one: a
 * coordinator or institution lead only oversees their *own* programme.
 * Without the programme check below, `can(role, 'programme.view')` alone
 * would let a coordinator in Programme A read (and, through
 * `programme.intervene`-gated routes, mutate) a pairing in Programme B just
 * by knowing its id — the same tenant boundary `getMentorships(scope)` and
 * friends enforce for list reads would be silently missing for every
 * single-record read. Admins are the one role that legitimately spans every
 * programme (see {@link import('../db').ALL_PROGRAMMES}), so they are exempt.
 */
export function accessLevel(principal: Principal, mentorship: Mentorship): AccessLevel {
  if (isParticipant(mentorship, principal.user.id)) return 'participant';
  if (!can(principal.role, 'programme.view')) return 'none';
  if (principal.role === 'admin' || principal.user.programmeId === mentorship.programmeId) {
    return 'oversight';
  }
  return 'none';
}

/** True when the principal is in the pairing (admins included, for support). */
export function canReadPrivate(principal: Principal, mentorship: Mentorship): boolean {
  return (
    isParticipant(mentorship, principal.user.id) || can(principal.role, 'platform.admin')
  );
}

/** True when the principal may see the pairing at all. */
export function canReadMentorship(principal: Principal, mentorship: Mentorship): boolean {
  return accessLevel(principal, mentorship) !== 'none';
}

export type Resolution<T> =
  | { ok: true; mentorship: Mentorship; value: T }
  | { ok: false; reason: 'missing' | 'denied' };

/**
 * Resolves a mentorship id for a principal.
 *
 * `missing` and `denied` are kept apart so callers can decide what to leak:
 * routes answer 404 for both, so an outsider cannot use the status code to
 * discover which ids exist.
 */
export function resolveMentorship(
  principal: Principal,
  mentorshipId: string,
  level: 'private' | 'read' = 'private',
): Resolution<Mentorship> {
  const mentorship = getMentorship(mentorshipId);
  if (!mentorship) return { ok: false, reason: 'missing' };

  const allowed =
    level === 'private'
      ? canReadPrivate(principal, mentorship)
      : canReadMentorship(principal, mentorship);

  if (!allowed) return { ok: false, reason: 'denied' };
  return { ok: true, mentorship, value: mentorship };
}
