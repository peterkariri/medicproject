import { randomBytes } from 'node:crypto';
import { randomId } from './auth/crypto';
import { store } from './data/store';
import { assertOk, isSupabaseConfigured, supabase, TABLES } from './supabase';
import type { Invite, InviteRole } from './types';

/**
 * Invite persistence.
 *
 * `hydrate()` deliberately never touches `invites` (same as `programmes` —
 * see its own comment in `data/hydrate.ts`): a claim link is always looked up
 * by its one-time code, never listed in bulk on a page render, so there is no
 * "load this into every request's store" case to serve. Reads and writes go
 * straight to Postgres when configured, mirroring `fetchPersonDirect` in
 * `auth/session.ts`; without Supabase (local dev, tests) they fall back to
 * the in-memory `store.invites` array so the feature still works end to end.
 */

const INVITE_TTL_DAYS = 14;

export function isInviteRole(value: unknown): value is InviteRole {
  return value === 'mentor' || value === 'mentee' || value === 'coordinator';
}

export interface CreateInviteInput {
  personId: string;
  programmeId: string;
  email: string;
  role: InviteRole;
  createdBy: string;
}

export interface CreateInviteResult {
  invite: Invite;
  /** False when the write to Postgres failed — the invite exists only for this request. */
  persisted: boolean;
  /** Why it wasn't saved, when it wasn't. */
  error?: string;
}

/**
 * Opens a claim link for a person an admin just imported. Never throws: a
 * bulk import creating fifty people is not made to fail because the
 * fifty-first invite couldn't be written, but the caller is told exactly
 * which ones didn't persist so it can surface that honestly rather than
 * emailing a link that will 404 on the next request.
 */
export async function createInvite(input: CreateInviteInput): Promise<CreateInviteResult> {
  const invite: Invite = {
    id: randomId('inv'),
    programmeId: input.programmeId,
    personId: input.personId,
    email: input.email.trim().toLowerCase(),
    role: input.role,
    code: randomBytes(24).toString('base64url'),
    createdBy: input.createdBy,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString(),
    acceptedAt: null,
    acceptedBy: null,
    revokedAt: null,
  };

  store.invites.push(invite);

  if (!supabase) return { invite, persisted: true };

  try {
    const { error } = await supabase.from(TABLES.invites).insert(invite);
    assertOk(TABLES.invites, error);
    return { invite, persisted: true };
  } catch (err) {
    console.error(
      `[invites] failed to persist invite for ${invite.email} — the claim link will not survive past this request:`,
      err,
    );
    return { invite, persisted: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/** Looks up a still-usable invite by its code — used at claim time. */
export async function getInviteByCode(code: string): Promise<Invite | null> {
  if (supabase) {
    const { data, error } = await supabase
      .from(TABLES.invites)
      .select('*')
      .eq('code', code)
      .maybeSingle();
    assertOk(TABLES.invites, error);
    return (data as Invite) ?? null;
  }
  return store.invites.find((i) => i.code === code) ?? null;
}

export type InviteStatus = 'pending' | 'accepted' | 'revoked' | 'expired';

export function inviteStatus(invite: Invite): InviteStatus {
  if (invite.revokedAt) return 'revoked';
  if (invite.acceptedAt) return 'accepted';
  if (new Date(invite.expiresAt).getTime() < Date.now()) return 'expired';
  return 'pending';
}

/** Marks an invite claimed by the User account just created for it. */
export async function markInviteAccepted(id: string, userId: string): Promise<void> {
  const patch = { acceptedAt: new Date().toISOString(), acceptedBy: userId };

  const local = store.invites.find((i) => i.id === id);
  if (local) Object.assign(local, patch);

  if (!isSupabaseConfigured()) return;
  const { error } = await supabase!.from(TABLES.invites).update(patch).eq('id', id);
  assertOk(TABLES.invites, error);
}
