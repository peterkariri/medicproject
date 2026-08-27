import { badRequest, ok, readJson } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { createPerson } from '@/lib/db';
import { distributeEqually } from '@/lib/distribution';
import {
  formatGoogleSheetCsvUrl,
  parseCsvText,
  processMentorRows,
} from '@/lib/data/import';

export const POST = withStore(async (request: Request) => {
  const auth = await guard('programme.view');
  if (!auth.ok) return auth.response;

  const body = await readJson<{
    csvContent?: string;
    googleSheetUrl?: string;
    rawRows?: Record<string, string>[];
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

  if (body?.rawRows && Array.isArray(body.rawRows)) {
    parsedRows = body.rawRows;
  } else if (rawCsv.trim()) {
    parsedRows = parseCsvText(rawCsv);
  } else {
    return badRequest('Provide CSV content, a Google Sheet URL, or structured rows.');
  }

  if (parsedRows.length === 0) {
    return badRequest('No mentor records found in the provided data.');
  }

  const { valid, errors } = processMentorRows(parsedRows, auth.auth.user.programmeId);

  if (valid.length === 0) {
    return badRequest(`No valid mentor rows could be imported. Errors: ${errors.map(e => `Row ${e.row}: ${e.error}`).join('; ')}`);
  }

  // Distribute *before* creating records, so each mentor is persisted with
  // its coordinator already set — the assignment used to be computed after
  // the fact and only shown once in the response, which meant it was never
  // actually stored anywhere and every coordinator's console still showed
  // the whole programme regardless of who it was "assigned" to.
  const plan = distributeEqually(valid, auth.auth.user.programmeId);

  const createdMentors = await Promise.all(
    plan.map((p) => createPerson({ ...p.item, assignedCoordinatorId: p.coordinatorId }))
  );

  return ok({
    importedCount: createdMentors.length,
    errorCount: errors.length,
    errors,
    assignments: plan.map((p) => ({
      mentorName: p.item.name,
      mentorEmail: p.item.email,
      assignedCoordinatorName: p.coordinatorName,
    })),
  });
});
