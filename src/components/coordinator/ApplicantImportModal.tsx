'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { Input, Textarea } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api-client';
import { CATEGORIES, categoryLabel, type PersonCategory } from '@/lib/categories';

export type ApplicantRole = 'mentor' | 'mentee';

interface ImportResponse {
  cohort: string | null;
  category: PersonCategory;
  categoryLabel: string;
  importedCount: number;
  /** People the database refused — not imported, no invite. */
  notSaved?: { name: string; email: string; error: string }[];
  returningCount: number;
  /** Accepted here too, but already paired this year in the other programme: left there. */
  keptElsewhere?: { name: string; email: string; programme: string }[];
  errorCount: number;
  errors: { row: number; error: string }[];
  assignments: { name: string; email: string; assignedCoordinatorName: string }[];
  invites: { name: string; email: string; delivered: boolean; hasLogin?: boolean; error?: string }[];
  /** Already had a login from another role in an earlier year: it now opens the new record. */
  loginsMoved?: { name: string; email: string }[];
}

interface PreviewResponse {
  preview: true;
  cohort: string | null;
  category: PersonCategory;
  categoryLabel: string;
  returningCount: number;
  headers: string[];
  rowCount: number;
  suggestedMapping: Record<string, string>;
  sample: { name: string; email: string; specialty: string; location: string }[];
  sampleErrors: { row: number; error: string }[];
}

/**
 * The fields the importer fills, in display order. A copy of IMPORT_FIELDS
 * from the server lib, which can't be imported here — it pulls in node:crypto
 * through its module graph and would break the client bundle. Only the two
 * flagged `required` block an import when unmapped.
 */
const MAPPABLE_FIELDS: { key: string; label: string; required?: boolean }[] = [
  { key: 'name', label: 'Full name', required: true },
  { key: 'firstName', label: 'First name' },
  { key: 'middleName', label: 'Middle name' },
  { key: 'lastName', label: 'Last name' },
  { key: 'email', label: 'Email address', required: true },
  { key: 'specialty', label: 'Specialty / focus area' },
  { key: 'title', label: 'Job title' },
  { key: 'stage', label: 'Career stage' },
  { key: 'institution', label: 'Institution' },
  { key: 'location', label: 'Country / location' },
  { key: 'capacity', label: 'Mentee capacity' },
  { key: 'interests', label: 'Interests' },
  { key: 'languages', label: 'Languages' },
];

const COPY: Record<ApplicantRole, {
  title: string;
  noun: string;
  pluralNoun: string;
  endpoint: string;
  placeholder: string;
}> = {
  mentor: {
    title: 'Import Mentors',
    noun: 'mentor',
    pluralNoun: 'mentors',
    endpoint: '/api/mentors/import',
    placeholder:
      'Name, Email, Specialty, Title, Location, Capacity, Interests, Languages\nDr. Jane Doe, jane@hospital.org, Cardiology, Attending, Boston MA, 4, Global Health, English',
  },
  mentee: {
    title: 'Import SYPs',
    noun: 'SYP',
    pluralNoun: 'SYPs',
    endpoint: '/api/mentees/import',
    placeholder:
      'Name, Email, Stage, Area of Interest, Location, Languages\nAmara Okafor, amara@student.edu, MS3, Global Surgery, Lagos, English',
  },
};

/**
 * Bulk-roster import for either side of a cohort. One component because the
 * two flows — pick a source, review the result, resend a failed invite —
 * are identical; only the wording and which endpoint gets hit differ.
 */
export function ApplicantImportModal({
  role,
  open,
  onClose,
  onImportComplete,
  cohort: initialCohort,
  category: initialCategory,
}: {
  role: ApplicantRole;
  open: boolean;
  onClose: () => void;
  onImportComplete?: () => void;
  /** The year these people join; the picker starts on it. Defaults to the current year. */
  cohort?: string;
  /** The application form these people came through. Required to import — see the picker. */
  category?: PersonCategory;
}) {
  const copy = COPY[role];
  const [tab, setTab] = useState<'csv' | 'google'>('csv');
  const [csvText, setCsvText] = useState('');
  const [googleUrl, setGoogleUrl] = useState('');
  // Set only when the last selection was a real .xlsx/.xls file, parsed
  // client-side into rows. `.xlsx` is a binary zip container, not text —
  // reading it with FileReader.readAsText() (the old behavior) produced
  // garbage that failed CSV parsing silently, so "Excel" support didn't
  // actually work despite the file picker accepting it.
  const [rawRows, setRawRows] = useState<Record<string, string>[] | null>(null);
  const [parsedFileName, setParsedFileName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResponse | null>(null);
  // The confirmation step. `preview` holds what the server read; `mapping` is
  // field -> header, seeded from the server's guess and editable before import.
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const { push } = useToast();
  // The cohort year these people join; starts on the current cohort.
  const [cohorts, setCohorts] = useState<string[]>([]);
  const [cohort, setCohort] = useState(initialCohort ?? '');
  // No default: a WMW list filed as General would be matched with the wrong mentors.
  const [category, setCategory] = useState<PersonCategory | ''>(initialCategory ?? '');

  useEffect(() => {
    if (!open) return;
    let live = true;
    api
      .get<{ labels: string[]; current: string | null }>('/api/cohorts')
      .then((res) => {
        if (!live) return;
        setCohorts(res.labels);
        setCohort((c) => c || res.current || res.labels[0] || '');
      })
      .catch(() => {
        // No cohorts yet, or the migration isn't applied: import untagged.
      });
    return () => {
      live = false;
    };
  }, [open]);

  function reset() {
    setResult(null);
    setPreview(null);
    setMapping({});
    setCsvText('');
    setRawRows(null);
    setParsedFileName(null);
    setGoogleUrl('');
  }

  /** The chosen data source, whichever tab is active. */
  function sourcePayload() {
    return tab === 'google'
      ? { googleSheetUrl: googleUrl }
      : rawRows
        ? { rawRows }
        : { csvContent: csvText };
  }

  /** field -> header, inverted from the server's header -> field guess. */
  function mappingToFieldHeaders(headerToField: Record<string, string>) {
    const out: Record<string, string> = {};
    for (const [header, field] of Object.entries(headerToField)) {
      if (field) out[field] = header;
    }
    return out;
  }

  /** header -> field, the shape the API wants, built from the editor state. */
  function fieldHeadersToMapping(fieldToHeader: Record<string, string>) {
    const out: Record<string, string> = {};
    for (const [field, header] of Object.entries(fieldToHeader)) {
      if (header) out[header] = field;
    }
    return out;
  }

  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    const isExcel = /\.(xlsx|xls)$/i.test(file.name);

    if (isExcel) {
      setBusy(true);
      setRawRows(null);
      try {
        const { readSheet } = await import('read-excel-file/browser');
        const rows = await readSheet(file);
        if (rows.length < 2) {
          setError('That spreadsheet needs a header row plus at least one data row.');
          return;
        }
        const headers: string[] = rows[0]!.map((h) => String(h ?? '').trim().toLowerCase());
        const records: Record<string, string>[] = rows.slice(1).map((row) => {
          const record: Record<string, string> = {};
          headers.forEach((h: string, idx: number) => {
            const cell = row[idx];
            record[h] = cell == null ? '' : String(cell);
          });
          return record;
        });
        setRawRows(records);
        setCsvText('');
        setParsedFileName(file.name);
      } catch {
        setError('Could not read that Excel file — it may be corrupted or password-protected. Try exporting it as CSV instead.');
      } finally {
        setBusy(false);
      }
      return;
    }

    setRawRows(null);
    setParsedFileName(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      setCsvText(content || '');
    };
    reader.readAsText(file);
  }

  // Step one: read the data without writing anything, and show how the columns
  // mapped. `overrideMapping` is passed when the admin has adjusted the guess
  // and wants to re-check it.
  async function runPreview(overrideMapping?: Record<string, string>) {
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<PreviewResponse>(copy.endpoint, {
        ...sourcePayload(),
        preview: true,
        ...(cohort ? { cohort } : {}),
        ...(category ? { category } : {}),
        ...(overrideMapping ? { mapping: overrideMapping } : {}),
      });
      setPreview(res);
      setMapping(mappingToFieldHeaders(res.suggestedMapping));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `Could not read that ${copy.noun} data. Check the format.`);
    } finally {
      setBusy(false);
    }
  }

  // Step two: import for real, under the mapping shown in the editor.
  async function runImport() {
    const chosen = fieldHeadersToMapping(mapping);
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<ImportResponse>(copy.endpoint, {
        ...sourcePayload(),
        mapping: chosen,
        ...(cohort ? { cohort } : {}),
        category,
      });
      setResult(res);
      setPreview(null);
      push(
        `Imported ${res.importedCount} ${res.categoryLabel} ${copy.pluralNoun}${res.cohort ? ` into ${res.cohort}` : ''}${
          res.returningCount ? `; ${res.returningCount} returning` : ''
        }.`,
        'success',
      );
      if (onImportComplete) onImportComplete();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `Failed to import ${copy.pluralNoun}.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await runPreview();
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={copy.title}
      description={`Upload CSV / Excel ${copy.noun} data or link to a Google Sheet / Google Forms responses link.`}
    >
      <div className="flex flex-col gap-6">
        <div className="flex rounded-xl bg-surface-container-high p-1">
          <button
            type="button"
            onClick={() => setTab('csv')}
            className={`flex-1 rounded-lg py-2 text-label-md font-semibold transition-colors ${
              tab === 'csv'
                ? 'bg-surface text-primary shadow-sm'
                : 'text-on-surface-variant hover:text-primary'
            }`}
          >
            CSV / File Upload
          </button>
          <button
            type="button"
            onClick={() => setTab('google')}
            className={`flex-1 rounded-lg py-2 text-label-md font-semibold transition-colors ${
              tab === 'google'
                ? 'bg-surface text-primary shadow-sm'
                : 'text-on-surface-variant hover:text-primary'
            }`}
          >
            Google Sheets Link
          </button>
        </div>

        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-2xl border border-error/30 bg-error-container/50 p-4 text-label-md text-on-error-container">
            <Icon name="warning" size={18} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </p>
        )}

        {result ? (
          <div className="flex flex-col gap-4 rounded-2xl border border-outline-variant/30 bg-surface-container-low p-4">
            <div className="flex items-center gap-3 text-success">
              <Icon name="check_circle" size={24} />
              <div>
                <h4 className="text-label-lg font-bold">Import Completed</h4>
                <p className="text-label-sm text-on-surface-variant">
                  {result.importedCount} {result.categoryLabel} {copy.pluralNoun} imported & distributed across coordinators
                  {result.cohort ? ` into ${result.cohort}` : ''}.
                </p>
                {(result.notSaved?.length ?? 0) > 0 && (
                  <p role="alert" className="mt-2 text-label-sm font-semibold text-error">
                    {result.notSaved!.length} could not be saved and were not imported: {result.notSaved![0].error}
                  </p>
                )}
                {result.returningCount > 0 && (
                  <p className="text-label-sm text-on-surface-variant">
                    {result.returningCount} already had an account from an earlier year and were added to{' '}
                    {result.cohort ?? 'this import'} without a new invite.
                  </p>
                )}
                {(result.keptElsewhere?.length ?? 0) > 0 && (
                  <div role="status" className="mt-2 text-label-sm text-on-surface">
                    <p className="font-semibold">
                      {result.keptElsewhere!.length} are already paired this year in another programme and were left there:
                    </p>
                    <ul className="mt-1 list-disc pl-5 text-on-surface-variant">
                      {result.keptElsewhere!.map((k) => (
                        <li key={k.email}>
                          {k.name} ({k.email}) — {k.programme}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            {result.assignments.length > 0 && (
              <div className="mt-2">
                <p className="mb-2 text-label-sm font-semibold text-primary">Unbiased Coordinator Distribution:</p>
                <ul className="flex flex-col gap-1.5 text-label-sm text-on-surface-variant">
                  {result.assignments.map((a, idx) => (
                    <li key={idx} className="flex justify-between border-b border-outline-variant/10 pb-1">
                      <span className="font-medium text-primary">{a.name}</span>
                      <span className="text-secondary">Assigned to: {a.assignedCoordinatorName}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.invites.length > 0 && (
              <div className="mt-2">
                <p className="mb-2 text-label-sm font-semibold text-primary">Account activation emails:</p>
                <ul className="flex flex-col gap-1.5 text-label-sm">
                  {result.invites.map((invite, idx) => (
                    <li key={idx} className="flex flex-col gap-0.5 border-b border-outline-variant/10 pb-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-primary">{invite.name}</span>
                        <span className={invite.delivered || invite.hasLogin ? 'text-success' : 'text-error'}>
                          {invite.hasLogin ? 'Already has a login' : invite.delivered ? 'Sent' : 'Not sent'}
                        </span>
                      </div>
                      {invite.hasLogin && (
                        <span className="text-label-sm text-on-surface-variant">
                          Signed up before in another role: their login now opens this profile, with the same password.
                        </span>
                      )}
                      {invite.error && (
                        <span className="text-label-sm text-on-surface-variant">{invite.error}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <Button onClick={reset} variant="outline" size="sm" className="mt-2">
              Import More {copy.pluralNoun[0]!.toUpperCase() + copy.pluralNoun.slice(1)}
            </Button>
          </div>
        ) : preview ? (
          (() => {
            // Rows that would fail, estimated from the sample the server
            // returned. The required fields drive the headline: if either name
            // or email is unmapped, nothing will import, so say so loudly.
            // A first-name column stands in for a full-name one: the parts are joined.
            const missingRequired = MAPPABLE_FIELDS.filter(
              (f) => f.required && !mapping[f.key] && !(f.key === 'name' && mapping.firstName),
            );
            return (
              <div className="flex flex-col gap-5">
                <div className="rounded-2xl border border-outline-variant/30 bg-surface-container-low p-4">
                  <p className="text-label-lg font-bold text-primary">
                    Read {preview.rowCount} row{preview.rowCount === 1 ? '' : 's'}
                  </p>
                  <p className="mt-1 text-label-sm text-on-surface-variant">
                    Check each field lines up with the right column, then import. Nothing has been
                    saved yet.
                  </p>
                  {preview.returningCount > 0 && (
                    <p className="mt-1 text-label-sm text-on-surface-variant">
                      {preview.returningCount} of them already have an account from an earlier year. They keep it and
                      are added to this cohort instead of being created twice.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-[1fr_1.3fr] items-center gap-3">
                  <label htmlFor="import-category" className="text-label-md font-semibold text-on-surface">
                    Application form <span className="text-error">*</span>
                  </label>
                  <select
                    id="import-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PersonCategory | '')}
                    className="rounded-xl border border-outline-variant/50 bg-surface-container-lowest px-3 py-2 text-label-md text-on-surface outline-none focus:border-primary"
                  >
                    <option value="" disabled>
                      Choose one
                    </option>
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="-mt-2 text-label-sm text-on-surface-variant">
                  {category
                    ? `Matched only with ${categoryLabel(category)} ${copy.noun === 'mentor' ? 'SYPs' : 'mentors'}.`
                    : 'Pick the form this list came from, so these people are matched within their own programme.'}
                </p>

                {cohorts.length > 0 && (
                  <div className="grid grid-cols-[1fr_1.3fr] items-center gap-3">
                    <label htmlFor="import-cohort" className="text-label-md font-semibold text-on-surface">
                      Cohort year
                    </label>
                    <select
                      id="import-cohort"
                      value={cohort}
                      onChange={(e) => setCohort(e.target.value)}
                      className="rounded-xl border border-outline-variant/50 bg-surface-container-lowest px-3 py-2 text-label-md text-on-surface outline-none focus:border-primary"
                    >
                      {cohorts.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {missingRequired.length > 0 && (
                  <p role="alert" className="flex items-start gap-2 rounded-2xl border border-error/30 bg-error-container/50 p-3 text-label-sm text-on-error-container">
                    <Icon name="warning" size={16} className="mt-0.5 shrink-0" />
                    <span>
                      {missingRequired.map((f) => f.label).join(' and ')} {missingRequired.length === 1 ? 'is' : 'are'} required but
                      not matched to a column. Pick the right column below, or nothing will import.
                    </span>
                  </p>
                )}

                <div className="flex flex-col gap-2.5">
                  {MAPPABLE_FIELDS.map((field) => (
                    <div key={field.key} className="grid grid-cols-[1fr_1.3fr] items-center gap-3">
                      <label htmlFor={`map-${field.key}`} className="text-label-md text-on-surface">
                        {field.label}
                        {field.required && <span className="text-error"> *</span>}
                      </label>
                      <select
                        id={`map-${field.key}`}
                        value={mapping[field.key] ?? ''}
                        onChange={(e) =>
                          setMapping((m) => ({ ...m, [field.key]: e.target.value }))
                        }
                        className="rounded-xl border border-outline-variant/50 bg-surface-container-lowest px-3 py-2 text-label-md text-on-surface outline-none focus:border-primary"
                      >
                        <option value="">— not in the file —</option>
                        {preview.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                {preview.sample.length > 0 && (
                  <div className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4">
                    <p className="mb-2 text-label-sm font-semibold text-primary">
                      First {preview.sample.length} under this mapping
                    </p>
                    <ul className="flex flex-col gap-1.5 text-label-sm text-on-surface-variant">
                      {preview.sample.map((row, idx) => (
                        <li key={idx} className="flex flex-col border-b border-outline-variant/10 pb-1">
                          <span className="font-medium text-primary">{row.name || '(no name)'}</span>
                          <span className="break-all">{row.email || '(no email)'}{row.specialty ? ` · ${row.specialty}` : ''}{row.location ? ` · ${row.location}` : ''}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {preview.sampleErrors.length > 0 && (
                  <p className="text-label-sm text-on-surface-variant">
                    {preview.sampleErrors.length} of the first rows have problems, e.g. row{' '}
                    {preview.sampleErrors[0]!.row}: {preview.sampleErrors[0]!.error}.
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <Button onClick={runImport} loading={busy} disabled={busy || missingRequired.length > 0 || !category}>
                    Import {preview.rowCount} {category ? `${CATEGORIES.find((c) => c.id === category)!.short} ` : ''}
                    {copy.pluralNoun}
                  </Button>
                  <Button
                    onClick={() => runPreview(fieldHeadersToMapping(mapping))}
                    variant="outline"
                    disabled={busy}
                  >
                    Re-check with this mapping
                  </Button>
                  <Button onClick={() => setPreview(null)} variant="ghost" disabled={busy}>
                    Back
                  </Button>
                </div>
              </div>
            );
          })()
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {tab === 'csv' ? (
              <>
                <div>
                  <label className="mb-2 block text-label-md font-semibold text-primary">
                    Upload CSV or Excel File
                  </label>
                  <input
                    type="file"
                    accept=".csv, .txt, .xlsx, .xls"
                    onChange={handleFileSelect}
                    className="block w-full rounded-xl border border-outline-variant/40 bg-surface p-3 text-label-md text-on-surface"
                  />
                </div>

                {parsedFileName && rawRows && (
                  <p className="flex items-center gap-2 rounded-xl border border-success/30 bg-success-container/20 p-3 text-label-sm text-on-success-container">
                    <Icon name="check_circle" size={16} className="shrink-0" />
                    Parsed {rawRows.length} row{rawRows.length === 1 ? '' : 's'} from {parsedFileName}
                  </p>
                )}

                <div>
                  <Textarea
                    label="Or paste CSV raw data"
                    showLabel
                    rows={6}
                    value={csvText}
                    onChange={(e) => {
                      setCsvText(e.target.value);
                      setRawRows(null);
                      setParsedFileName(null);
                    }}
                    placeholder={copy.placeholder}
                  />
                </div>
              </>
            ) : (
              <div>
                <Input
                  label="Google Sheets / Forms URL"
                  showLabel
                  type="url"
                  value={googleUrl}
                  onChange={(e) => setGoogleUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/1BxiMVs0.../edit"
                />
                <p className="mt-2 text-label-sm text-on-surface-variant">
                  Make sure link sharing is turned on (&quot;Anyone with the link can view&quot;) so the CSV stream can be fetched.
                </p>
              </div>
            )}

            <Button
              type="submit"
              loading={busy}
              disabled={busy || (tab === 'csv' ? !(csvText.trim() || (rawRows && rawRows.length > 0)) : !googleUrl.trim())}
            >
              Preview columns
            </Button>
          </form>
        )}
      </div>
    </Drawer>
  );
}
