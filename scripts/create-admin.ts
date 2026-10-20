/* eslint-disable no-console */
import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'node:crypto';

/**
 * Creates the first admin account in a fresh database.
 *
 *   npm run db:admin -- --email you@org.org --name "Your Name"
 *
 * This exists because there is no other way in. Self-service sign-up is
 * disabled (`src/app/(auth)/signup/page.tsx` redirects away), and the invite
 * flow that replaced it can only be driven by an admin who already exists — so
 * a brand new database has no route to a first login.
 *
 * It deliberately does NOT go through `createUser()`, which forces
 * `twoFactorEnabled: true` and `emailVerified: false` on every account it
 * makes. That is correct for real signups, but it means the account could only
 * be used once email delivery works. This writes the row directly as active,
 * verified and 2FA-off, so the account works with a password alone — which is
 * what you need before SMTP is configured.
 *
 * Do NOT use `npm run db:seed` for this. That seeds `demoUsers()`, whose
 * password hash is of `GhmpDemo!2025` — a string hardcoded in
 * `src/components/auth/DemoAccounts.tsx`, a client component, so it ships to
 * every browser. Those rows authenticate through the ordinary password path
 * (the demo *bypass* is gated to non-Supabase, the hash is not), which would
 * leave five publicly-known logins, one of them an admin, in a real database.
 */

const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
};

/** Alphanumeric only — unambiguous to read aloud and safe in any shell. */
function generatePassword(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = randomBytes(24);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

async function main() {
  const { config } = await import('dotenv');
  config({ path: '.env.local' });

  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    console.error('Missing credentials. Set SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local.');
    process.exit(1);
  }

  const email = arg('email')?.trim().toLowerCase();
  const name = arg('name')?.trim();
  if (!email || !name) {
    console.error('Usage: npm run db:admin -- --email you@org.org --name "Your Name"');
    process.exit(1);
  }

  // Taken from the environment rather than argv so it does not land in shell
  // history or the process list.
  const password = process.env.ADMIN_PASSWORD?.trim() || generatePassword();
  const generated = !process.env.ADMIN_PASSWORD;

  const client = createClient(url, key, { auth: { persistSession: false } });
  const { hashPassword } = await import('../src/lib/auth/crypto');

  const existing = await client.from('users').select('id').eq('email', email).maybeSingle();
  if (existing.error) throw new Error(`users lookup failed: ${existing.error.message}`);
  if (existing.data) {
    console.error(`An account already exists for ${email}. Nothing written.`);
    process.exit(1);
  }

  // people.institutionId is NOT NULL and references institutions(id), so an
  // institution has to exist before the profile can.
  let institutionId: string;
  const inst = await client.from('institutions').select('id').limit(1);
  if (inst.error) throw new Error(`institutions lookup failed: ${inst.error.message}`);
  if (inst.data?.length) {
    institutionId = inst.data[0]!.id as string;
    console.log(`Using existing institution ${institutionId}.`);
  } else {
    institutionId = 'inst-bootstrap';
    const created = await client.from('institutions').insert({
      id: institutionId,
      name: 'Global Health Mentorships',
      shortName: 'GHMP',
      type: 'medical-school',
      country: '—',
      metrics: {},
    });
    if (created.error) throw new Error(`institution insert failed: ${created.error.message}`);
    console.log(`Created institution ${institutionId}.`);
  }

  const personId = `per-admin-${randomBytes(4).toString('hex')}`;
  const person = await client.from('people').insert({
    id: personId,
    name,
    role: 'admin',
    title: 'Administrator',
    specialty: 'Programme administration',
    stage: 'staff',
    institutionId,
    location: '—',
    email,
  });
  if (person.error) throw new Error(`people insert failed: ${person.error.message}`);

  const user = await client.from('users').insert({
    id: `usr-admin-${randomBytes(4).toString('hex')}`,
    email,
    name,
    role: 'admin',
    personId,
    passwordHash: await hashPassword(password),
    status: 'active',
    twoFactorEnabled: false,
    emailVerified: true,
    createdAt: new Date().toISOString(),
    lastLoginAt: null,
    failedLogins: 0,
  });
  if (user.error) throw new Error(`users insert failed: ${user.error.message}`);

  console.log(`\nAdmin account created for ${email}.`);
  if (generated) {
    console.log(`Password: ${password}`);
    console.log('Shown once and never stored in plaintext. Save it now, then change it after signing in.');
  } else {
    console.log('Password: the value of ADMIN_PASSWORD.');
  }
  console.log('\n2FA is off for this account so it works before SMTP exists. Turn it on once mail is configured.');
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
