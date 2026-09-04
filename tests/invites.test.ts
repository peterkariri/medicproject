import { beforeEach, describe, expect, it } from 'vitest';
import { __resetStore, createPerson } from '@/lib/db';
import { __resetAuthStore, getUserByEmail } from '@/lib/auth/store';
import { redeemInvite } from '@/lib/auth/service';
import { createInvite, getInviteByCode, inviteStatus, markInviteAccepted } from '@/lib/invites';
import { DEMO_PROGRAMME_ID } from '@/lib/seed';

beforeEach(() => {
  __resetAuthStore();
  __resetStore();
});

async function importedMentor(email = 'new.mentor@example.org') {
  return createPerson({
    name: 'Dr. New Mentor',
    role: 'mentor',
    programmeId: DEMO_PROGRAMME_ID,
    email,
  });
}

describe('invites — the only path to a working login', () => {
  it('creates a pending invite tied to the already-imported person', async () => {
    const person = await importedMentor();
    const { invite, persisted } = await createInvite({
      personId: person.id,
      programmeId: person.programmeId,
      email: person.email,
      role: 'mentor',
      createdBy: 'usr_admin',
    });

    expect(persisted).toBe(true);
    expect(invite.personId).toBe(person.id);
    expect(invite.email).toBe(person.email.toLowerCase());
    expect(inviteStatus(invite)).toBe('pending');
    expect(await getInviteByCode(invite.code)).toEqual(invite);
  });

  it('is expired once its expiry has passed', async () => {
    const person = await importedMentor();
    const { invite } = await createInvite({
      personId: person.id,
      programmeId: person.programmeId,
      email: person.email,
      role: 'mentor',
      createdBy: 'usr_admin',
    });
    invite.expiresAt = new Date(Date.now() - 1000).toISOString();
    expect(inviteStatus(invite)).toBe('expired');
  });

  it('is revoked or accepted once marked so', async () => {
    const person = await importedMentor();
    const { invite } = await createInvite({
      personId: person.id,
      programmeId: person.programmeId,
      email: person.email,
      role: 'mentor',
      createdBy: 'usr_admin',
    });

    await markInviteAccepted(invite.id, 'usr_new');
    const reread = await getInviteByCode(invite.code);
    expect(inviteStatus(reread!)).toBe('accepted');
  });

  it('redeeming a valid invite creates a User for the existing Person and issues a signup challenge', async () => {
    const person = await importedMentor('redeem.me@example.org');
    const { invite } = await createInvite({
      personId: person.id,
      programmeId: person.programmeId,
      email: person.email,
      role: 'mentor',
      createdBy: 'usr_admin',
    });

    const result = await redeemInvite(invite.code, 'CorrectHorse42!!');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.purpose).toBe('signup');

    const user = await getUserByEmail(person.email);
    expect(user).toBeTruthy();
    expect(user?.personId).toBe(person.id);
    expect(user?.role).toBe('mentor');
    // 2FA stays on even for an invite-created account — no login path skips it.
    expect(user?.twoFactorEnabled).toBe(true);

    const claimed = await getInviteByCode(invite.code);
    expect(inviteStatus(claimed!)).toBe('accepted');
  });

  it('rejects an invalid code', async () => {
    const result = await redeemInvite('not-a-real-code', 'CorrectHorse42!!');
    expect(result.ok).toBe(false);
  });

  it('rejects a weak password without creating an account', async () => {
    const person = await importedMentor('weak.pw@example.org');
    const { invite } = await createInvite({
      personId: person.id,
      programmeId: person.programmeId,
      email: person.email,
      role: 'mentor',
      createdBy: 'usr_admin',
    });

    const result = await redeemInvite(invite.code, 'short1');
    expect(result.ok).toBe(false);
    expect(await getUserByEmail(person.email)).toBeFalsy();
  });

  it('rejects an already-accepted invite — a forwarded link cannot be claimed twice', async () => {
    const person = await importedMentor('once.only@example.org');
    const { invite } = await createInvite({
      personId: person.id,
      programmeId: person.programmeId,
      email: person.email,
      role: 'mentor',
      createdBy: 'usr_admin',
    });

    const first = await redeemInvite(invite.code, 'CorrectHorse42!!');
    expect(first.ok).toBe(true);

    const second = await redeemInvite(invite.code, 'AnotherPass99!!');
    expect(second.ok).toBe(false);
  });

  it('rejects a revoked invite', async () => {
    const person = await importedMentor('revoked@example.org');
    const { invite } = await createInvite({
      personId: person.id,
      programmeId: person.programmeId,
      email: person.email,
      role: 'mentor',
      createdBy: 'usr_admin',
    });
    invite.revokedAt = new Date().toISOString();

    const result = await redeemInvite(invite.code, 'CorrectHorse42!!');
    expect(result.ok).toBe(false);
  });
});
