import { createHmac, createPublicKey, createVerify, generateKeyPairSync } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  __resetStore,
  getCall,
  getMentorship,
  joinCall,
  leaveCall,
  minutesTogether,
  openCall,
  pingCall,
  sweepCalls,
} from '@/lib/db';
import { jitsiRoom, roomNameFor } from '@/lib/jitsi';

const PAIR = 'ms-jenkins-chen';
const MENTEE = 'p-sarah-jenkins';
const MENTOR = 'p-sarah-chen';
const MIN = 60_000;

beforeEach(() => {
  __resetStore();
});

describe('video call attendance', () => {
  it('books a session when the pair were in the call together long enough', async () => {
    const t0 = Date.now();
    const before = getMentorship(PAIR)!.sessionsCompleted;

    const first = (await joinCall(PAIR, MENTOR, t0))!;
    const second = (await joinCall(PAIR, MENTEE, t0 + 1 * MIN))!;
    // The second person joins the call the first one opened.
    expect(second.id).toBe(first.id);

    await leaveCall(first.id, MENTEE, t0 + 11 * MIN);
    expect(getCall(first.id)!.endedAt).toBeNull(); // the mentor is still in it

    const done = (await leaveCall(first.id, MENTOR, t0 + 12 * MIN))!;
    expect(done.call.endedAt).not.toBeNull();
    expect(done.call.held).toBe(true);
    expect(done.call.durationMin).toBe(10);
    expect(getMentorship(PAIR)!.sessionsCompleted).toBe(before + 1);
    expect(openCall(PAIR)).toBeUndefined();
  });

  it('does not count a call one person sat in alone', async () => {
    const t0 = Date.now();
    const before = getMentorship(PAIR)!.sessionsCompleted;
    const call = (await joinCall(PAIR, MENTOR, t0))!;
    const done = (await leaveCall(call.id, MENTOR, t0 + 30 * MIN))!;
    expect(done.call.held).toBe(false);
    expect(done.call.durationMin).toBe(0);
    expect(getMentorship(PAIR)!.sessionsCompleted).toBe(before);
  });

  it('does not count a few minutes together', async () => {
    const t0 = Date.now();
    const call = (await joinCall(PAIR, MENTOR, t0))!;
    await joinCall(PAIR, MENTEE, t0);
    await leaveCall(call.id, MENTEE, t0 + 3 * MIN);
    const done = (await leaveCall(call.id, MENTOR, t0 + 3 * MIN))!;
    expect(done.call.held).toBe(false);
    expect(done.call.durationMin).toBe(3);
  });

  it('closes stays whose browser went quiet, at their last check-in', async () => {
    const t0 = Date.now();
    const call = (await joinCall(PAIR, MENTOR, t0))!;
    await joinCall(PAIR, MENTEE, t0);
    await pingCall(call.id, MENTOR, t0 + 8 * MIN);
    await pingCall(call.id, MENTEE, t0 + 8 * MIN);

    // Both laptops closed; nothing more arrives. A while later the room is read.
    await sweepCalls(PAIR, t0 + 20 * MIN);
    const ended = getCall(call.id)!;
    expect(ended.endedAt).not.toBeNull();
    expect(ended.held).toBe(true);
    expect(ended.durationMin).toBe(8);
  });

  it('keeps a call open while check-ins keep arriving', async () => {
    const t0 = Date.now();
    const call = (await joinCall(PAIR, MENTOR, t0))!;
    await pingCall(call.id, MENTOR, t0 + 2 * MIN);
    await sweepCalls(PAIR, t0 + 4 * MIN);
    expect(getCall(call.id)!.endedAt).toBeNull();
  });

  it('merges rejoins rather than double counting', () => {
    const at = (m: number) => new Date(Date.UTC(2027, 0, 1, 10, m)).toISOString();
    const stay = (personId: string, a: number, b: number) => ({
      personId,
      joinedAt: at(a),
      lastSeenAt: at(b),
      leftAt: at(b),
    });
    const stays = [
      stay('a', 0, 20),
      stay('a', 10, 30), // second tab, overlapping
      stay('b', 5, 15),
      stay('b', 25, 40),
    ];
    expect(minutesTogether(stays, 'a', 'b')).toBe(15);
  });
});

describe('jitsi rooms', () => {
  const user = { id: MENTOR, name: 'Sarah Chen', email: 'sarah@example.org' };
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it('gives each pairing its own stable, unguessable room', () => {
    expect(roomNameFor(PAIR)).toBe(roomNameFor(PAIR));
    expect(roomNameFor(PAIR)).not.toBe(roomNameFor('ms-other'));
    expect(roomNameFor(PAIR)).not.toContain('jenkins');
    expect(roomNameFor(PAIR)).toMatch(/^ghmp-[0-9a-f]{32}$/);
  });

  it('uses the public server when nothing is configured', () => {
    delete process.env.JITSI_DOMAIN;
    delete process.env.JITSI_JAAS_APP_ID;
    const room = jitsiRoom(PAIR, user);
    expect(room).toMatchObject({ domain: 'meet.jit.si', mode: 'public', jwt: null });
  });

  it('signs a token for a self-hosted server with token auth', () => {
    process.env.JITSI_DOMAIN = 'https://meet.example.org/';
    process.env.JITSI_APP_ID = 'ghmp';
    process.env.JITSI_APP_SECRET = 'a-long-test-secret';
    const room = jitsiRoom(PAIR, user, { moderator: true });
    expect(room.domain).toBe('meet.example.org');
    expect(room.scriptUrl).toBe('https://meet.example.org/external_api.js');
    const [h, p, sig] = room.jwt!.split('.');
    expect(createHmac('sha256', 'a-long-test-secret').update(`${h}.${p}`).digest('base64url')).toBe(
      sig,
    );
    const payload = JSON.parse(Buffer.from(p!, 'base64url').toString());
    expect(payload).toMatchObject({
      aud: 'ghmp',
      iss: 'ghmp',
      sub: 'meet.example.org',
      moderator: true,
    });
    expect(payload.room).toBe(roomNameFor(PAIR));
  });

  it('signs a JaaS token with the private key', () => {
    const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    process.env.JITSI_JAAS_APP_ID = 'vpaas-magic-cookie-test';
    process.env.JITSI_JAAS_KEY_ID = 'vpaas-magic-cookie-test/key1';
    process.env.JITSI_JAAS_PRIVATE_KEY = privateKey
      .export({ type: 'pkcs8', format: 'pem' })
      .toString()
      .replace(/\n/g, '\\n');
    const room = jitsiRoom(PAIR, user);
    expect(room.mode).toBe('jaas');
    expect(room.roomName).toBe(`vpaas-magic-cookie-test/${roomNameFor(PAIR)}`);
    const [h, p, sig] = room.jwt!.split('.');
    const ok = createVerify('RSA-SHA256')
      .update(`${h}.${p}`)
      .verify(
        createPublicKey(publicKey.export({ type: 'spki', format: 'pem' })),
        Buffer.from(sig!, 'base64url'),
      );
    expect(ok).toBe(true);
    expect(JSON.parse(Buffer.from(h!, 'base64url').toString()).kid).toBe(
      'vpaas-magic-cookie-test/key1',
    );
    expect(JSON.parse(Buffer.from(p!, 'base64url').toString())).toMatchObject({
      aud: 'jitsi',
      iss: 'chat',
      sub: 'vpaas-magic-cookie-test',
    });
  });
});
