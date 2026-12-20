import { createPrivateKey, createSign, createHmac } from 'node:crypto';
import { keyedName } from './auth/crypto';

/**
 * Video sessions run on Jitsi, embedded in the session room so nobody leaves
 * the app and the room can report who joined and for how long.
 *
 * Three ways to run it, picked by the environment:
 *
 * - **JaaS** (Jitsi as a Service, 8x8): set `JITSI_JAAS_APP_ID`,
 *   `JITSI_JAAS_KEY_ID` and `JITSI_JAAS_PRIVATE_KEY`. Calls are signed with
 *   your key, so only people the app lets in can join.
 * - **Your own Jitsi server**: set `JITSI_DOMAIN` (e.g. meet.example.org). If
 *   that server uses token authentication, also set `JITSI_APP_ID` and
 *   `JITSI_APP_SECRET` to the values in its prosody config.
 * - **Nothing set**: the public meet.jit.si. Fine for trying it out; the
 *   public server limits calls embedded in other sites, so not for real use.
 *
 * Room names are a keyed hash of the pairing id: unguessable, and the same
 * for both members of the pair every time.
 */

export interface JitsiRoom {
  domain: string;
  roomName: string;
  jwt: string | null;
  /** Jitsi's External API script, served by the same server. */
  scriptUrl: string;
  /** Which of the three setups is in use, for the page to explain itself. */
  mode: 'jaas' | 'self-hosted' | 'public';
}

const PUBLIC_DOMAIN = 'meet.jit.si';
const TOKEN_HOURS = 4;

const b64url = (value: string | Buffer) => Buffer.from(value).toString('base64url');

function pem(value: string): string {
  // Env files often carry the key on one line with literal \n.
  return value.includes('\\n') ? value.replace(/\\n/g, '\n') : value;
}

export function jitsiMode(): JitsiRoom['mode'] {
  if (
    process.env.JITSI_JAAS_APP_ID &&
    process.env.JITSI_JAAS_PRIVATE_KEY &&
    process.env.JITSI_JAAS_KEY_ID
  ) {
    return 'jaas';
  }
  return process.env.JITSI_DOMAIN?.trim() ? 'self-hosted' : 'public';
}

export function roomNameFor(mentorshipId: string): string {
  return `ghmp-${keyedName(mentorshipId, 'jitsi-room').slice(0, 32)}`;
}

export function jitsiRoom(
  mentorshipId: string,
  user: { id: string; name: string; email: string },
  { moderator = false, now = Date.now() }: { moderator?: boolean; now?: number } = {},
): JitsiRoom {
  const mode = jitsiMode();
  const room = roomNameFor(mentorshipId);
  const iat = Math.floor(now / 1000);
  const exp = iat + TOKEN_HOURS * 3600;
  const userInfo = { id: user.id, name: user.name, email: user.email };

  if (mode === 'jaas') {
    const appId = process.env.JITSI_JAAS_APP_ID!.trim();
    const header = { alg: 'RS256', typ: 'JWT', kid: process.env.JITSI_JAAS_KEY_ID!.trim() };
    const payload = {
      aud: 'jitsi',
      iss: 'chat',
      sub: appId,
      room,
      iat,
      nbf: iat - 10,
      exp,
      context: {
        user: { ...userInfo, moderator: moderator ? 'true' : 'false' },
        features: { recording: 'false', livestreaming: 'false', transcription: 'false' },
      },
    };
    const body = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
    const signature = createSign('RSA-SHA256')
      .update(body)
      .sign(createPrivateKey(pem(process.env.JITSI_JAAS_PRIVATE_KEY!)))
      .toString('base64url');
    return {
      domain: '8x8.vc',
      roomName: `${appId}/${room}`,
      jwt: `${body}.${signature}`,
      scriptUrl: `https://8x8.vc/${appId}/external_api.js`,
      mode,
    };
  }

  if (mode === 'self-hosted') {
    const domain = process.env
      .JITSI_DOMAIN!.trim()
      .replace(/^https?:\/\//, '')
      .replace(/\/+$/, '');
    const appId = process.env.JITSI_APP_ID?.trim();
    const secret = process.env.JITSI_APP_SECRET?.trim();
    const scriptUrl = `https://${domain}/external_api.js`;
    if (!appId || !secret) return { domain, roomName: room, jwt: null, scriptUrl, mode };
    const header = { alg: 'HS256', typ: 'JWT' };
    const payload = {
      aud: appId,
      iss: appId,
      sub: domain,
      room,
      iat,
      exp,
      moderator,
      context: { user: userInfo },
    };
    const body = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
    const signature = createHmac('sha256', secret).update(body).digest('base64url');
    return { domain, roomName: room, jwt: `${body}.${signature}`, scriptUrl, mode };
  }

  return {
    domain: PUBLIC_DOMAIN,
    roomName: room,
    jwt: null,
    scriptUrl: `https://${PUBLIC_DOMAIN}/external_api.js`,
    mode,
  };
}
