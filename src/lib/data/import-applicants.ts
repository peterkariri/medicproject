import { badRequest, ok, readJson } from '@/lib/api';
import type { AuthContext } from '@/lib/auth/session';
import { inviteEmail, sendMail } from '@/lib/auth/mailer';
import { createInvite } from '@/lib/invites';
import { createPerson } from '@/lib/db';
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
  }>(request);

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

  let parsedRows: Record<string, string>[] = [];
  let headers: string[] = [];

  if (body?.rawRows && Array.isArray(body.rawRows)) {
    parsedRows = body.rawRows;
    headers = Object.keys(parsedRows[0] ?? {});
  } else if (rawCsv.trim()) {
    // Headers keep their original wording here, because a mapping is built
    // against what the form actually asked. `parseCsvText` (lower-cased) is
    // still used when no mapping is supplied, so existing sheets keep working.
    const parsed = parseCsv(rawCsv);
    headers = parsed.headers;
    parsedRows = body?.mapping ? parsed.rows : parseCsvText(rawCsv);
  } else {
    return badRequest('Provide CSV content, a Google Sheet URL, or structured rows.');
  }

  if (parsedRows.length === 0) {
    return badRequest(`No ${role} records found in the provided data.`);
  }

  if (body?.mapping) parsedRows = applyMapping(parsedRows, body.mapping);

  // A dry run: show what was read and how it would map, so nobody discovers a
  // shifted column by finding fifty wrong people in the roster afterwards.
  if (body?.preview) {
    const suggested = suggestMapping(headers);
    // Preview under the mapping that would actually be used. Without this the
    // sample is computed from raw form headers, which match no alias, so a
    // perfectly importable sheet previews as zero valid rows — the opposite
    // of the reassurance a dry run is for.
    const previewRows = body.mapping
      ? parsedRows
      : applyMapping(parseCsv(rawCsv).rows, suggested);
    const sample = processApplicantRows(previewRows.slice(0, 10), role, auth.user.programmeId);
    return ok({
      preview: true,
      headers,
      rowCount: parsedRows.length,
      suggestedMapping: suggested,
      sample: sample.valid.slice(0, 10).map((p) => ({
        name: p.name,
        email: p.email,
        specialty: p.specialty,
        location: p.location,
      })),
      sampleErrors: sample.errors.slice(0, 10),
    });
  }

  const { valid, errors } = processApplicantRows(parsedRows, role, auth.user.programmeId);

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
  const plan = distributeEqually(valid, auth.user.programmeId);

  const createdPeople = await Promise.all(
    plan.map((p) => createPerson({ ...p.item, assignedCoordinatorId: p.coordinatorId })),
  );

  // A bulk import is the *only* way this role gets a login (see roles.ts —
  // there is no self-service sign-up), so every row created above also gets
  // a claim link. Nothing here is allowed to fail silently: an admin who
  // just imported fifty real people needs to know if any of them didn't
  // actually get emailed, rather than assuming "imported" means "can log in."
  const origin = new URL(request.url).origin;
  const invites = await Promise.all(
    createdPeople.map(async (person) => {
      const { invite, persisted } = await createInvite({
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
          error: 'Could not save the invite record — apply the latest database migration and resend from the profile.',
        };
      }

      const claimUrl = `${origin}/claim-account?code=${invite.code}`;
      const delivery = await sendMail(inviteEmail({ to: person.email, name: person.name, role, claimUrl }));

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
    importedCount: createdPeople.length,
    errorCount: errors.length,
    errors,
    assignments: plan.map((p) => ({
      name: p.item.name,
      email: p.item.email,
      assignedCoordinatorName: p.coordinatorName,
    })),
    invites,
  });
}
