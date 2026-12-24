'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api-client';
import { categoryLabel, type PersonCategory } from '@/lib/categories';
import type { ImportSummary, RowError } from '@/lib/data/import-groups';

type Response = ImportSummary & { preview: boolean; cohort: string; category: PersonCategory; rowErrors: RowError[] };

/**
 * Loads groups matched outside the platform — one mentor and their SYPs per
 * group — as they are, instead of letting the Match button pair people itself.
 * Always previews first; nothing is emailed.
 */
export function GroupsImportDrawer({
  open,
  onClose,
  cohort,
  category,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  cohort: string;
  category: PersonCategory;
  onDone: () => void;
}) {
  const { push } = useToast();
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [sheetName, setSheetName] = useState<string | null>(null);
  const [preview, setPreview] = useState<Response | null>(null);
  const [result, setResult] = useState<Response | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const programme = categoryLabel(category);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setPreview(null);
    setResult(null);
    setRows(null);
    setBusy(true);
    try {
      const { default: readXlsxFile } = await import('read-excel-file/browser');
      const sheets = (await readXlsxFile(file)) as unknown as { sheet: string; data: unknown[][] }[];
      // The sheet with a Group and a Role column — "Groups" in the WMW workbook.
      const header = (data: unknown[][]) => (data[0] ?? []).map((h) => String(h ?? '').trim().toLowerCase());
      const chosen =
        sheets.find((s) => header(s.data).includes('group') && header(s.data).includes('role')) ?? null;
      if (!chosen) {
        setError('No sheet in that file has a "Group" and a "Role" column. Upload the matched groups workbook.');
        return;
      }
      const head = (chosen.data[0] ?? []).map((h) => String(h ?? '').trim());
      const records = chosen.data
        .slice(1)
        .filter((r) => r.some((v) => v !== null && String(v).trim() !== ''))
        .map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] instanceof Date ? (r[i] as Date).toISOString() : (r[i] ?? '')])));
      setRows(records);
      setFileName(file.name);
      setSheetName(chosen.sheet);
      await check(records);
    } catch {
      setError('Could not read that file. Save it as .xlsx and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function send(data: Record<string, unknown>[], dryRun: boolean) {
    return api.post<Response>('/api/admin/groups', { rows: data, cohort, category, preview: dryRun });
  }

  async function check(data: Record<string, unknown>[]) {
    try {
      setPreview(await send(data, true));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not check that file.');
    }
  }

  async function load() {
    if (!rows || !preview) return;
    const moves = preview.moved.length;
    if (
      !window.confirm(
        `Load ${preview.groups} groups into ${programme} ${cohort}?${moves ? ` ${moves} SYPs will move to the mentor the sheet gives them.` : ''}`,
      )
    )
      return;
    setBusy(true);
    setError(null);
    try {
      const res = await send(rows, false);
      setResult(res);
      setPreview(null);
      push(`Loaded ${res.groups} groups: ${res.paired} new pairs.`, 'success');
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The groups could not be loaded.');
    } finally {
      setBusy(false);
    }
  }

  const shown = result ?? preview;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={`Upload matched groups · ${programme} ${cohort}`}
      description="Pairs already decided by the team, loaded as they are. People already on the platform are found by email; nobody is emailed."
    >
      <div className="flex flex-col gap-5">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-outline-variant/60 p-6 text-center hover:border-primary">
          <Icon name="attach_file" size={28} className="text-primary" />
          <span className="text-label-lg font-semibold text-on-surface">
            {fileName ? fileName : 'Choose the matched groups workbook (.xlsx)'}
          </span>
          <span className="text-label-sm text-on-surface-variant">
            {sheetName
              ? `Reading the "${sheetName}" sheet`
              : 'One row per person: Group, Role (Mentor or Mentee), Name, Email — PF, score and reason are kept too'}
          </span>
          <input type="file" accept=".xlsx" className="sr-only" onChange={pick} disabled={busy} />
        </label>

        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-error/30 bg-error-container/50 p-3 text-label-md text-on-error-container">
            <Icon name="warning" size={18} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </p>
        )}

        {busy && !shown && <p className="text-label-md text-on-surface-variant">Reading…</p>}

        {shown && (
          <div className="flex flex-col gap-4">
            <p className="text-body-md font-semibold text-on-surface">
              {result ? 'Done.' : 'Nothing is saved yet. This is what loading the file will do:'}
            </p>
            <ul className="grid grid-cols-2 gap-2 text-label-md">
              <Fact label="Groups" value={shown.groups} />
              <Fact label={result ? 'New pairs made' : 'New pairs'} value={shown.paired} />
              <Fact label="Mentors already here" value={shown.mentors.existing} />
              <Fact label={result ? 'Mentors added' : 'Mentors to add'} value={shown.mentors.created} />
              <Fact label="SYPs already here" value={shown.mentees.existing} />
              <Fact label={result ? 'SYPs added' : 'SYPs to add'} value={shown.mentees.created} />
              {shown.alreadyPaired > 0 && <Fact label="Already paired as in the sheet" value={shown.alreadyPaired} />}
            </ul>

            {shown.pfs.length > 0 && (
              <Section title="PFs">
                {shown.pfs.map((p) => (
                  <li key={p.name}>
                    {p.name}:{' '}
                    {p.coordinator ? `their groups are assigned to ${p.coordinator}` : 'no coordinator by that name on the platform, so their groups stay unassigned'}
                  </li>
                ))}
              </Section>
            )}
            {shown.moved.length > 0 && (
              <Section title={`${shown.moved.length} SYPs move to the sheet's mentor`} tone="warn">
                {shown.moved.map((m) => (
                  <li key={m.name}>
                    {m.name}: {m.from} → {m.to}
                  </li>
                ))}
              </Section>
            )}
            {(shown.loginsMoved ?? []).length > 0 && (
              <Section title={`${shown.loginsMoved.length} signed up before in the other role — their login now opens this year's profile`}>
                {shown.loginsMoved.map((m) => (
                  <li key={m.email}>
                    {m.name}: {m.from} → {m.to} (same email and password)
                  </li>
                ))}
              </Section>
            )}
            {shown.duplicates.length > 0 && (
              <Section title={`${shown.duplicates.length} people have two records — the first is used`} tone="warn">
                {shown.duplicates.map((d) => (
                  <li key={d.email}>
                    {d.email}: {d.used}; not used: {d.others.join(', ')}
                  </li>
                ))}
              </Section>
            )}
            {shown.programmeFixed.length > 0 && (
              <Section title={`${shown.programmeFixed.length} saved without a programme — ${result ? 'now' : 'will be'} put in this one`}>
                {shown.programmeFixed.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </Section>
            )}
            {shown.capacityRaised.length > 0 && (
              <Section title="Mentor limits raised to fit their group">
                {shown.capacityRaised.map((c) => (
                  <li key={c.name}>
                    {c.name}: {c.from} → {c.to}
                  </li>
                ))}
              </Section>
            )}
            {shown.conflicts.length > 0 && (
              <Section title={`${shown.conflicts.length} skipped: email already used in another role`} tone="error">
                {shown.conflicts.map((c) => (
                  <li key={c.email}>
                    {c.name} ({c.email}): {c.problem}
                  </li>
                ))}
              </Section>
            )}
            {shown.rowErrors.length > 0 && (
              <Section title={`${shown.rowErrors.length} rows skipped`} tone="error">
                {shown.rowErrors.slice(0, 30).map((e) => (
                  <li key={`${e.line}-${e.error}`}>
                    Row {e.line}: {e.error}
                  </li>
                ))}
              </Section>
            )}
            {shown.failed.length > 0 && (
              <Section title={`${shown.failed.length} not saved`} tone="error">
                {shown.failed.map((f) => (
                  <li key={f.email}>
                    {f.name} ({f.email}): {f.error}
                  </li>
                ))}
              </Section>
            )}
            {!result && shown.sample.length > 0 && (
              <Section title="First groups in the file">
                {shown.sample.map((g) => (
                  <li key={g.group}>
                    <span className="font-semibold">Group {g.group}</span>
                    {g.pf ? ` (PF ${g.pf})` : ''}: {g.mentor} with {g.mentees.join(', ')}
                  </li>
                ))}
              </Section>
            )}

            {result ? (
              <p className="text-label-md text-on-surface-variant">
                Nobody has been emailed. When you&rsquo;re ready, use Send letters below: invite the new people first, then tell
                each mentor and SYP who they&rsquo;re paired with.
              </p>
            ) : (
              <Button onClick={load} loading={busy} disabled={busy || shown.groups === 0}>
                Load {shown.groups} groups into {cohort}
              </Button>
            )}
          </div>
        )}
      </div>
    </Drawer>
  );
}

function Fact({ label, value }: { label: string; value: number }) {
  return (
    <li className="rounded-lg bg-surface-container-low p-3">
      <p className="text-label-sm text-on-surface-variant">{label}</p>
      <p className="mt-0.5 text-body-lg font-semibold text-on-surface">{value.toLocaleString()}</p>
    </li>
  );
}

function Section({
  title,
  tone,
  children,
}: {
  title: string;
  tone?: 'warn' | 'error';
  children: React.ReactNode;
}) {
  const color = tone === 'error' ? 'text-error' : tone === 'warn' ? 'text-tertiary' : 'text-on-surface';
  return (
    <div>
      <p className={`text-label-md font-semibold ${color}`}>{title}</p>
      <ul className="mt-1 max-h-48 list-disc overflow-y-auto pl-5 text-label-md text-on-surface-variant">{children}</ul>
    </div>
  );
}
