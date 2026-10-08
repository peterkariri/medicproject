import { randomId } from './auth/crypto';
import { store } from './data/store';
import { assertOk, supabase, TABLES } from './supabase';
import type { Application, ApplicationRole, ApplicationStatus } from './types';

/**
 * Account application persistence.
 *
 * Like `invites`, `hydrate()` never touches this table: the admin queue reads
 * it directly and signup writes one row, so there is no "load into every
 * request's store" case to serve. Reads and writes go straight to Postgres
 * when configured and fall back to the in-memory `store.applications` array
 * otherwise, so the flow works end to end in local dev and tests.
 *
 * Unlike `createInvite`, a failed write here is fatal and throws. A bulk
 * import can reasonably report "forty-nine of fifty invites saved"; an
 * applicant pressing submit cannot be told "received" when nothing persisted.
 */

export function isApplicationRole(value: unknown): value is ApplicationRole {
  return value === 'mentor' || value === 'mentee';
}

const normalise = (email: string) => email.trim().toLowerCase();

export interface CreateApplicationInput {
  programmeId: string;
  name: string;
  email: string;
  requestedRole: ApplicationRole;
  institutionName: string;
  specialty: string;
  stage: string;
  location: string;
  motivation?: string | null;
  passwordHash: string;
}

export async function createApplication(input: CreateApplicationInput): Promise<Application> {
  const application: Application = {
    id: randomId('app'),
    programmeId: input.programmeId,
    name: input.name.trim(),
    email: normalise(input.email),
    requestedRole: input.requestedRole,
    institutionName: input.institutionName.trim(),
    specialty: input.specialty.trim(),
    stage: input.stage.trim(),
    location: input.location.trim(),
    motivation: input.motivation?.trim() || null,
    passwordHash: input.passwordHash,
    status: 'pending',
    createdAt: new Date().toISOString(),
    reviewedAt: null,
    reviewedBy: null,
    reviewNote: null,
    createdUserId: null,
  };

  if (supabase) {
    const { error } = await supabase.from(TABLES.applications).insert(application);
    assertOk(TABLES.applications, error);
  }
  store.applications.push(application);
  return application;
}

/**
 * The open application for an address, if there is one.
 *
 * Only ever used behind a password check — see `login()`. Returning this to an
 * anonymous caller would turn the signup form into an address oracle.
 */
export async function getPendingApplicationByEmail(email: string): Promise<Application | null> {
  const target = normalise(email);

  if (supabase) {
    const { data, error } = await supabase
      .from(TABLES.applications)
      .select('*')
      .eq('status', 'pending')
      .ilike('email', target)
      .maybeSingle();
    assertOk(TABLES.applications, error);
    return (data as Application | null) ?? null;
  }

  return store.applications.find((a) => a.status === 'pending' && a.email === target) ?? null;
}

/** Any application for an address, open or closed — used to reject duplicates. */
export async function getLatestApplicationByEmail(email: string): Promise<Application | null> {
  const target = normalise(email);

  if (supabase) {
    const { data, error } = await supabase
      .from(TABLES.applications)
      .select('*')
      .ilike('email', target)
      .order('createdAt', { ascending: false })
      .limit(1);
    assertOk(TABLES.applications, error);
    return ((data as Application[] | null) ?? [])[0] ?? null;
  }

  return (
    [...store.applications]
      .filter((a) => a.email === target)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null
  );
}

export async function getApplication(id: string): Promise<Application | null> {
  if (supabase) {
    const { data, error } = await supabase
      .from(TABLES.applications)
      .select('*')
      .eq('id', id)
      .maybeSingle();
    assertOk(TABLES.applications, error);
    return (data as Application | null) ?? null;
  }
  return store.applications.find((a) => a.id === id) ?? null;
}

/** The admin queue: pending first, newest first. */
export async function listApplications(status?: ApplicationStatus): Promise<Application[]> {
  if (supabase) {
    let query = supabase.from(TABLES.applications).select('*').limit(500);
    if (status) query = query.eq('status', status);
    const { data, error } = await query.order('createdAt', { ascending: false });
    assertOk(TABLES.applications, error);
    return (data as Application[] | null) ?? [];
  }

  return [...store.applications]
    .filter((a) => !status || a.status === status)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export interface ReviewInput {
  status: Exclude<ApplicationStatus, 'pending'>;
  reviewedBy: string;
  reviewNote?: string | null;
  createdUserId?: string | null;
}

export async function markApplicationReviewed(id: string, input: ReviewInput): Promise<void> {
  const patch = {
    status: input.status,
    reviewedAt: new Date().toISOString(),
    reviewedBy: input.reviewedBy,
    reviewNote: input.reviewNote?.trim() || null,
    createdUserId: input.createdUserId ?? null,
  };

  if (supabase) {
    const { error } = await supabase.from(TABLES.applications).update(patch).eq('id', id);
    assertOk(TABLES.applications, error);
  }

  const local = store.applications.find((a) => a.id === id);
  if (local) Object.assign(local, patch);
}
