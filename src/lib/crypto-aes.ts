import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';

const IV_LENGTH = 12; // GCM recommended

function keyFromEnv(): Buffer | null {
  const raw = process.env.COPILOT_ENCRYPTION_KEY;
  if (!raw) return null;
  return Buffer.from(raw, 'base64');
}

export function encryptJson(obj: unknown): { iv: string; data: string } | null {
  const key = keyFromEnv();
  if (!key) return null;
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const str = JSON.stringify(obj);
  const encrypted = Buffer.concat([cipher.update(str, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return { iv: Buffer.concat([iv, tag]).toString('base64'), data: encrypted.toString('base64') };
}

export function decryptJson(ivAndTagB64: string, dataB64: string): unknown | null {
  const key = keyFromEnv();
  if (!key) return null;
  const ivAndTag = Buffer.from(ivAndTagB64, 'base64');
  const iv = ivAndTag.slice(0, IV_LENGTH);
  const tag = ivAndTag.slice(IV_LENGTH);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]);
  return JSON.parse(decrypted.toString('utf8'));
}
