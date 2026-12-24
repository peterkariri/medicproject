import { badRequest, ok, readJson } from '@/lib/api';
import type { AuthContext } from '@/lib/auth/session';
import { inviteEmail, sendMail } from '@/lib/auth/mailer';
import { createInvite } from '@/lib/invites';
import { moveLoginToYear } from '@/lib/auth/relink';
import { inviteLetter, recordInviteSent } from '@/lib/letters';
import { publicOrigin } from '@/lib/public-origin';
import { createPerson, homeProgramme } from '@/lib/db';
import { activeCohort, mentorshipCohort, normaliseCohortLabel } from '@/lib/cohorts';
import { categoryLabel, categoryOf, parseCategory, type PersonCategory } from '@/lib/categories';
import { store } from '@/lib/data/store';
import { persistUpdate } from '@/lib/data/persist';
import { TABLES } from '@/lib/supabase';
import { distributeEqually } from '@/lib/distribution';
import {
  applyMapping,
  formatGoogleSheetCsvUrl,
  parseCsv,
  parseCsvText,
  processApplicantRows,
  suggestMapping,
  type ApplicantRole,
  type ColumnMapping,
} from '@/lib/data/import';

/**
 * The bulk-import pipeline shared by `/api/mentors/import` and
 * `/api/mentees/import`: parse a CSV/Google-Sheet/structured-rows payload,
 * distribute the valid rows across coordinators, create each Person, and
 * open a claim-account invite for each one. One function because the two
 * routes differ only in which role they import as — every fix to parsing,
 * distribution, or invite delivery used to have to land in two places, which
 * is exactly how the mentee side ended up simply not existing.
 */
export async function importApplicants(
  request: Request,
  auth: AuthContext,
  role: ApplicantRole,
): Promise<Response> {
  const body = await readJson<{
    csvContent?: string;
    googleSheetUrl?: string;
    rawRows?: Record<string, string>[];
    /**
     * Sheet header -> canonical field. Required for a Google Form export,
     * whose headers are the questions themselves and match none of the
     * built-in aliases. Omitted for a hand-made sheet, where the aliases
     * still do the job.
     */
    mapping?: ColumnMapping;
    /** Parse and report only — write nothing. */
    preview?: boolean;
    /**
     * The cohort year these people join. Defaults to the current cohort.
     * Must name a cohort the admin has created.
     */
    cohort?: string;
    /**
     * Which application form these people came through: 'general' or 'wmw'.
     * Matching pairs people only within the same one. Defaults to general.
     */
    category?: string;
  }>(request);

  let category: PersonCategory = 'general';
  if (body?.category !== undefined && body.category !== '') {
    const parsed = parseCategory(body.category);
    if (!parsed) return badRequest('Choose General programme or Women Mentoring Women.');
    category = parsed;
  }

  let cohort: string | null = null;
  if (body?.cohort !== undefined && body.cohort !== '') {
    const label = normaliseCohortLabel(body.cohort);
    const known = label ? store.cohorts.find((c) => c.label.toLowerCase() === label.toLowerCase()) : undefined;
    if (!known) return badRequest('Choose a cohort year that exists — create it in the admin console first.');
    cohort = known.label;
  } else {
    cohort = activeCohort()?.label ?? null;
  }

  // An admin may belong to no programme (the live admins don't): people go
  // into the one the platform's mentors and SYPs are in, never into none.
  const programmeId = homeProgramme(auth.user);

  let rawCsv = body?.csvContent ?? '';

  if (body?.googleSheetUrl) {
    const csvUrl = formatGoogleSheetCsvUrl(body.googleSheetUrl);
    if (!csvUrl) {
      return badRequest('That does not look like a Google Sheets URL (expected docs.google.com/spreadsheets/d/...).');
    }
    try {
      const res = await fetch(csvUrl, { redirect: 'follow' });
      if (!res.ok) {
        return badRequest('Could not fetch CSV from that Google Sheet URL. Ensure link sharing is enabled.');
      }
      rawCsv = await res.text();
    } catch {
      return badRequest('Failed to connect to Google Sheets URL.');
    }
  }

  // Original-cased rows and their headers. The mapping — whether the admin's
  // own or the one we guess — is built against the header's real wording,
  // which is the whole point when the header is a form question.
  let originalRows: Record<string, string>[] = [];
  let headers: string[] = [];

  if (body?.rawRows && Array.isArray(body.rawRows)) {
    originalRows = body.rawRows;
    headers = Object.keys(originalRows[0] ?? {});
  } else if (rawCsv.trim()) {
    const parsed = parseCsv(rawCsv);
    headers = parsed.headers;
    originalRows = parsed.rows;
  } else {
    return badRequest('Provide CSV content, a Google Sheet URL, or structured rows.');
  }

  if (originalRows.length === 0) {
    return badRequest(`No ${role} records found in the provided data.`);
  }

  // The mapping that will actually be applied: the admin's if they confirmed
  // one, otherwise the one we guess from the header wording. This is the fix
  // for the "every row: invalid email" failure — a Google Form header like
  // "What is your email address?" matches none of the exact-key aliases in
  // processApplicantRows, but suggestMapping catches it by keyword, and until
  // now that guess was only ever used in the preview, never on the real import.
  const mapping = body?.mapping ?? suggestMapping(headers);

  // Merge, rather than replace: the canonical keys (email, name, …) come from
  // the mapping, while the lower-cased original keys stay underneath so the
  // built-in aliases still catch anything the mapping left unassigned. Nothing
  // a hand-made sheet relied on is lost.
  const parsedRows = originalRows.map((row) => {
    const lowered: Record<string, string> = {};
    for (const [k, v] of Object.entries(row)) lowered[k.toLowerCase()] = v;
    return { ...lowered, ...applyMapping([row], mapping)[0] };
  });

  // A dry run: show what was read and how it would map, so nobody discovers a
  // shifted column by finding fifty wrong people in the roster afterwards.
  if (body?.preview) {
    // Previewed under the exact mapping the real import will use, so a dry run
    // that looks clean imports clean.
    const sample = processApplicantRows(parsedRows.slice(0, 10), role, programmeId);
    const all = processApplicantRows(parsedRows, role, programmeId);
    return ok({
      preview: true,
      cohort,
      category,
      categoryLabel: categoryLabel(category),
      returningCount: all.valid.filter((p) => findReturning(p.email, role, programmeId)).length,
      headers,
      rowCount: parsedRows.length,
      suggestedMapping: mapping,
      sample: sample.valid.slice(0, 10).map((p) => ({
        name: p.name,
        email: p.email,
        specialty: p.specialty,
        location: p.location,
      })),
      sampleErrors: sample.errors.slice(0, 10),
    });
  }

  const { valid, errors } = processApplicantRows(parsedRows, role, programmeId);

  if (valid.length === 0) {
    return badRequest(
      `No valid ${role} rows could be imported. Errors: ${errors.map((e) => `Row ${e.row}: ${e.error}`).join('; ')}`,
    );
  }

  // Distribute *before* creating records, so each row is persisted with its
  // coordinator already set — the assignment used to be computed after the
  // fact and only shown once in the response, which meant it was never
  // actually stored anywhere and every coordinator's console still showed
  // the whole programme regardless of who it was "assigned" to.
  // Someone already on the roster in this role — a mentor coming back for a
  // second year — keeps their record and their login, and gains this cohort.
  // Creating a second person would split their history in two, and their
  // claim link would fail anyway: an email can hold only one account.
  const returning: { name: string; email: string }[] = [];
  const keptElsewhere: { name: string; email: string; programme: string }[] = [];
  const fresh: typeof valid = [];
  /** People whose one login now opens the record made or found here (see relink.ts). */
  const loginsMoved: { name: string; email: string }[] = [];
  const seen = new Set<string>();
  for (const row of valid) {
    if (seen.has(row.email)) continue;
    seen.add(row.email);
    const existing = findReturning(row.email, role, programmeId);
    if (!existing) {
      fresh.push(row);
      continue;
    }
    // Their latest form decides their category: someone who applied to WMW
    // this year is matched in WMW, whatever they did before — unless they are
    // already paired this year in the other one. Accepted to both, they stay
    // where their pairing is: switching would quietly pull them out of it.
    const patch: { cohorts?: string[]; category?: PersonCategory; programmeId?: string } = {};
    if (!existing.programmeId) patch.programmeId = programmeId;
    if (cohort && !(existing.cohorts ?? []).includes(cohort)) patch.cohorts = [...(existing.cohorts ?? []), cohort];
    if (categoryOf(existing) !== category) {
      const pairedThisYear =
        !!cohort &&
        store.mentorships.some(
          (m) =>
            m.status === 'active' &&
            (m.menteeId === existing.id || m.mentorId === existing.id) &&
            mentorshipCohort(m) === cohort,
        );
      if (pairedThisYear) {
        keptElsewhere.push({ name: existing.name, email: existing.email, programme: categoryLabel(categoryOf(existing)) });
      } else {
        patch.category = category;
      }
    }
    if (Object.keys(patch).length) {
      await persistUpdate(TABLES.people, { id: existing.id }, patch);
      Object.assign(existing, patch);
    }
    if ((await moveLoginToYear(existing, cohort)).moved) loginsMoved.push({ name: existing.name, email: existing.email });
    returning.push({ name: existing.name, email: existing.email });
  }

  const plan = distributeEqually(fresh, programmeId);

  // One at a time, and each failure kept: a person the database refused is
  // reported as not saved, never counted as imported.
  const createdPeople: Awaited<ReturnType<typeof createPerson>>[] = [];
  const notSaved: { name: string; email: string; error: string }[] = [];
  for (const p of plan) {
    try {
      createdPeople.push(
        await createPerson({
          ...p.item,
          assignedCoordinatorId: p.coordinatorId,
          ...(cohort ? { cohorts: [cohort] } : {}),
          category,
        }),
      );
    } catch (err) {
      notSaved.push({ name: p.item.name, email: p.item.email, error: err instanceof Error ? err.message : String(err) });
    }
  }
  if (createdPeople.length === 0 && notSaved.length > 0 && returning.length === 0) {
    return badRequest(`Nobody was saved. ${notSaved[0].error}`);
  }

  // A bulk import is the *only* way this role gets a login (see roles.ts —
  // there is no self-service sign-up), so every row created above also gets
  // a claim link. Nothing here is allowed to fail silently: an admin who
  // just imported fifty real people needs to know if any of them didn't
  // actually get emailed, rather than assuming "imported" means "can log in."
  const origin = publicOrigin(request);
  const invites = await Promise.all(
    createdPeople.map(async (person) => {
      // Already signed up in another role in an earlier year: their login now
      // opens this record, and a claim link would only fail ("an account
      // already exists"), so they sign in with the password they have.
      if ((await moveLoginToYear(person, cohort)).moved) {
        loginsMoved.push({ name: person.name, email: person.email });
        return { name: person.name, email: person.email, delivered: false, hasLogin: true, error: undefined };
      }
      const { invite, persisted, error: inviteError } = await createInvite({
        personId: person.id,
        programmeId: person.programmeId,
        email: person.email,
        role,
        createdBy: auth.account.id,
      });

      if (!persisted) {
        return {
          name: person.name,
          email: person.email,
          delivered: false,
          error: `Could not save the invite record (${inviteError ?? 'unknown error'}). Resend it from the person's profile once that is fixed.`,
        };
      }

      const claimUrl = `${origin}/claim-account?code=${invite.code}`;
      // With a year, the full selection letter (programme, dates, sign-in steps),
      // recorded so the admin's Send invites button skips them.
      const delivery = await sendMail(
        cohort
          ? inviteLetter(person, { cohort, category }, claimUrl)
          : inviteEmail({ to: person.email, name: person.name, role, claimUrl }),
      );
      if (delivery.delivered && cohort) await recordInviteSent(person, cohort);

      return {
        name: person.name,
        email: person.email,
        delivered: delivery.delivered,
        error: delivery.delivered
          ? undefined
          : delivery.transport === 'log'
            ? 'Mailer not configured — the claim link was logged to the server console instead of emailed.'
            : delivery.error,
      };
    }),
  );

  return ok({
    cohort,
    category,
    categoryLabel: categoryLabel(category),
    importedCount: createdPeople.length,
    notSaved,
    returningCount: returning.length,
    returning,
    loginsMoved,
    keptElsewhere,
    errorCount: errors.length,
    errors,
    assignments: plan.filter((p) => !notSaved.some((n) => n.email === p.item.email)).map((p) => ({
      name: p.item.name,
      email: p.item.email,
      assignedCoordinatorName: p.coordinatorName,
    })),
    invites,
  });
}

/**
 * An existing person with this email and role in the programme, from any
 * cohort — or saved with no programme at all, which an admin without one used
 * to produce. They are the same person; a second record would split their
 * history and leave them two invites for one login.
 */
function findReturning(email: string, role: ApplicantRole, programmeId: string) {
  const address = email.trim().toLowerCase();
  const matches = store.people.filter(
    (p) => p.role === role && (p.programmeId === programmeId || !p.programmeId) && p.email.trim().toLowerCase() === address,
  );
  return matches.find((p) => p.programmeId === programmeId) ?? matches[0];
}
