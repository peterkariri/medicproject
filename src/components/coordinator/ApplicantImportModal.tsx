'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { Input, Textarea } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api-client';

export type ApplicantRole = 'mentor' | 'mentee';

interface ImportResponse {
  importedCount: number;
  errorCount: number;
  errors: { row: number; error: string }[];
  assignments: { name: string; email: string; assignedCoordinatorName: string }[];
  invites: { name: string; email: string; delivered: boolean; error?: string }[];
}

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
}: {
  role: ApplicantRole;
  open: boolean;
  onClose: () => void;
  onImportComplete?: () => void;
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
  const { push } = useToast();

  function reset() {
    setResult(null);
    setCsvText('');
    setRawRows(null);
    setParsedFileName(null);
    setGoogleUrl('');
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);

    try {
      const payload = tab === 'google'
        ? { googleSheetUrl: googleUrl }
        : rawRows
          ? { rawRows }
          : { csvContent: csvText };

      const res = await api.post<ImportResponse>(copy.endpoint, payload);
      setResult(res);
      push(`Successfully imported ${res.importedCount} ${copy.pluralNoun}!`, 'success');
      if (onImportComplete) onImportComplete();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `Failed to import ${copy.pluralNoun}. Check data format.`);
    } finally {
      setBusy(false);
    }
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
                  {result.importedCount} {copy.pluralNoun} imported & distributed across coordinators.
                </p>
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
                        <span className={invite.delivered ? 'text-success' : 'text-error'}>
                          {invite.delivered ? 'Sent' : 'Not sent'}
                        </span>
                      </div>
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
              {copy.title}
            </Button>
          </form>
        )}
      </div>
    </Drawer>
  );
}
