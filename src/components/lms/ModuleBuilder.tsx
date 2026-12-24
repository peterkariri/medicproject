'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip, type ChipTone } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { Input, Textarea } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import type { AdminView, MentorView } from '@/lib/lms';
import { ResourceIcon, resourceMeta } from './ResourceIcon';

type Track = AdminView['tracks'][number];
type Module = Track['modules'][number];
type GuidedModule = MentorView['modules'][number];
type Mentee = MentorView['mentees'][number];

const STATE: Record<string, { label: string; tone: ChipTone }> = {
  completed: { label: 'Completed', tone: 'success' },
  open: { label: 'Open', tone: 'primary' },
  locked: { label: 'Locked', tone: 'neutral' },
};

/** Shared mutate-then-refresh, with the server's message shown on failure. */
function useMutate() {
  const router = useRouter();
  const { push } = useToast();
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();
  return {
    busy,
    async run(action: () => Promise<unknown>, success?: string) {
      setBusy(true);
      try {
        await action();
        if (success) push(success);
        startTransition(() => router.refresh());
        return true;
      } catch (err) {
        push(err instanceof ApiError ? err.message : 'Something went wrong. Try again.', 'error');
        return false;
      } finally {
        setBusy(false);
      }
    },
  };
}

function NewModuleForm({ track, onDone }: { track: Track; onDone: () => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const { busy, run } = useMutate();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const ok = await run(
      () => api.post('/api/lms/modules', { track: track.track, title, description }),
      'Module created',
    );
    if (ok) onDone();
  }

  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <h2 className="text-body-lg font-semibold text-primary">New module · {track.label}</h2>
        <Input
          label="Title"
          showLabel
          placeholder="e.g. Module 1 — Writing a research question"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={160}
          required
          autoFocus
        />
        <Textarea
          label="What this module covers (optional)"
          showLabel
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={2000}
        />
        <div className="flex gap-3">
          <Button type="submit" disabled={busy || !title.trim()}>
            <Icon name="add" size={18} />
            Create module
          </Button>
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}

function AddResource({ moduleId }: { moduleId: string }) {
  const [mode, setMode] = useState<'link' | 'pdf' | null>(null);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const { busy, run } = useMutate();

  const reset = () => {
    setMode(null);
    setTitle('');
    setUrl('');
    setNote('');
  };

  async function submitLink(event: FormEvent) {
    event.preventDefault();
    if (await run(() => api.post(`/api/lms/modules/${moduleId}/resources`, { kind: 'link', title, url, note }), 'Link added')) {
      reset();
    }
  }

  async function submitPdf(event: FormEvent) {
    event.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.set('file', file);
    if (title.trim()) form.set('title', title.trim());
    if (note.trim()) form.set('note', note.trim());
    const ok = await run(async () => {
      const res = await fetch(`/api/lms/modules/${moduleId}/resources`, { method: 'POST', body: form });
      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new ApiError(
          res.status < 500 && payload?.error ? payload.error : 'The upload failed. Try again.',
          res.status,
        );
      }
    }, 'PDF uploaded');
    if (ok) reset();
  }

  if (!mode) {
    return (
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => setMode('link')}>
          <Icon name="link" size={16} />
          Add a link or video
        </Button>
        <Button size="sm" variant="outline" onClick={() => setMode('pdf')}>
          <Icon name="upload" size={16} />
          Upload a PDF
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={mode === 'link' ? submitLink : submitPdf}
      className="flex flex-col gap-4 rounded-lg border border-outline-variant/40 p-4"
    >
      {mode === 'link' ? (
        <>
          <Input
            label="Link"
            showLabel
            type="url"
            placeholder="https://www.youtube.com/watch?v=…"
            hint="YouTube, Vimeo, Google Drive or any web page. Videos are linked, never uploaded."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
            autoFocus
          />
          <Input
            label="Title (optional)"
            showLabel
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
          />
        </>
      ) : (
        <>
          <label className="flex flex-col gap-1.5 text-label-sm text-on-surface-variant">
            PDF file (up to 15 MB)
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,.pdf"
              required
              className="text-body-md text-on-surface file:mr-3 file:rounded-lg file:border-0 file:bg-surface-container file:px-3 file:py-1.5 file:text-label-md file:text-primary"
            />
          </label>
          <Input
            label="Title (optional — the file name otherwise)"
            showLabel
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
          />
        </>
      )}
      <NoteField value={note} onChange={setNote} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? 'Saving…' : mode === 'link' ? 'Add link' : 'Upload'}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={reset}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function ModuleCard({
  module,
  index,
  count,
  readOnly,
}: {
  module: Module;
  index: number;
  count: number;
  readOnly: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(module.title);
  const [description, setDescription] = useState(module.description);
  const [editingResource, setEditingResource] = useState<string | null>(null);
  const { busy, run } = useMutate();

  const patch = (body: unknown, message?: string) => run(() => api.patch(`/api/lms/modules/${module.id}`, body), message);

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-label-md font-semibold text-on-primary">
            {index + 1}
          </span>
          {editing ? (
            <form
              className="flex min-w-[16rem] flex-1 flex-col gap-3"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await patch({ title, description }, 'Module saved')) setEditing(false);
              }}
            >
              <Input label="Title" showLabel value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} required />
              <Textarea label="Description" showLabel rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />
              <div className="flex gap-2">
                <Button size="sm" type="submit" disabled={busy}>Save</Button>
                <Button size="sm" type="button" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
              </div>
            </form>
          ) : (
            <div className="min-w-0">
              <p className="text-label-sm uppercase tracking-wide text-on-surface-variant">Module {index + 1}</p>
              <h3 className="text-body-lg font-semibold text-primary">{module.title}</h3>
              {module.description && (
                <p className="mt-1 whitespace-pre-line text-body-md text-on-surface-variant">{module.description}</p>
              )}
            </div>
          )}
        </div>
        {!readOnly && !editing && (
          <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" aria-label="Move up" disabled={busy || index === 0} onClick={() => patch({ move: 'up' })}>
              <Icon name="arrow_upward" size={18} />
            </Button>
            <Button size="sm" variant="ghost" aria-label="Move down" disabled={busy || index === count - 1} onClick={() => patch({ move: 'down' })}>
              <Icon name="arrow_downward" size={18} />
            </Button>
            <Button size="sm" variant="ghost" aria-label="Edit module" onClick={() => { setTitle(module.title); setDescription(module.description); setEditing(true); }}>
              <Icon name="edit" size={18} />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label="Delete module"
              disabled={busy}
              onClick={() => {
                if (window.confirm(`Delete "${module.title}" with its resources and every SYP's progress on it? This cannot be undone.`)) {
                  void run(() => api.delete(`/api/lms/modules/${module.id}`), 'Module deleted');
                }
              }}
            >
              <Icon name="delete" size={18} />
            </Button>
          </div>
        )}
      </div>

      <section className="flex flex-col gap-3">
        <h4 className="text-label-md font-semibold text-primary">Resources ({module.resources.length})</h4>
        {module.resources.length === 0 ? (
          <p className="text-label-sm text-on-surface-variant">No resources yet. Add a PDF or a link to a video or page.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-outline-variant/30">
            {module.resources.map((r) => (
              <li key={r.id} className="flex items-start gap-3 py-2">
                <ResourceIcon resource={r} />
                {editingResource === r.id ? (
                  <ResourceEditForm resource={r} onDone={() => setEditingResource(null)} />
                ) : (
                  <ResourceText resource={r} />
                )}
                {!readOnly && editingResource !== r.id && (
                  <Button size="sm" variant="ghost" aria-label={`Edit ${r.title}`} disabled={busy} onClick={() => setEditingResource(r.id)}>
                    <Icon name="edit" size={18} />
                  </Button>
                )}
                {!readOnly && editingResource !== r.id && (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Remove ${r.title}`}
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(`Remove "${r.title}"?`)) {
                        void run(() => api.delete(`/api/lms/resources/${r.id}`), 'Resource removed');
                      }
                    }}
                  >
                    <Icon name="close" size={18} />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {!readOnly && <AddResource moduleId={module.id} />}
      </section>

    </Card>
  );
}

function NoteField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Textarea
      label="Note (optional) — shown with the resource to PFs, mentors and SYPs"
      showLabel
      rows={2}
      placeholder="e.g. Watch up to 12:00, then read pages 3–7 before your session."
      value={value}
      onChange={(e) => onChange(e.target.value)}
      maxLength={500}
    />
  );
}

/** A resource's linked title, kind and note, as every view shows it. */
function ResourceText({ resource: r }: { resource: Module['resources'][number] }) {
  return (
    <div className="min-w-0 flex-1">
      <a href={r.url ?? '#'} target="_blank" rel="noopener noreferrer" className="block truncate text-label-md font-semibold text-primary hover:underline">
        {r.title}
      </a>
      <p className="text-label-sm text-on-surface-variant">{resourceMeta(r)}</p>
      {r.note && <p className="mt-1 whitespace-pre-line text-body-md text-on-surface">{r.note}</p>}
    </div>
  );
}

function ResourceEditForm({ resource, onDone }: { resource: Module['resources'][number]; onDone: () => void }) {
  const [title, setTitle] = useState(resource.title);
  const [note, setNote] = useState(resource.note);
  const { busy, run } = useMutate();
  return (
    <form
      className="flex min-w-0 flex-1 flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await run(() => api.patch(`/api/lms/resources/${resource.id}`, { title, note }), 'Resource saved')) onDone();
      }}
    >
      <Input label="Title" showLabel value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} required />
      <NoteField value={note} onChange={setNote} />
      <div className="flex gap-2">
        <Button size="sm" type="submit" disabled={busy}>Save</Button>
        <Button size="sm" type="button" variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}

/** Header block shared by the module cards: stage number, title, description. */
function StageHeading({ module, index }: { module: { title: string; description: string }; index: number }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-label-md font-semibold text-on-primary">
        {index + 1}
      </span>
      <div className="min-w-0">
        <p className="text-label-sm uppercase tracking-wide text-on-surface-variant">Module {index + 1}</p>
        <h3 className="text-body-lg font-semibold text-primary">{module.title}</h3>
        {module.description && (
          <p className="mt-1 whitespace-pre-line text-body-md text-on-surface-variant">{module.description}</p>
        )}
      </div>
    </div>
  );
}

function ReadOnlyNote({ children = 'Console preview: read only.' }: { children?: string }) {
  return (
    <p className="flex items-center gap-2 text-label-md text-on-surface-variant">
      <Icon name="visibility" size={18} />
      {children}
    </p>
  );
}

/**
 * Both tracks, one tab each. Admins create, order and fill the modules; PFs
 * get the same view read only (`readOnlyNote` says why).
 */
export function TrackBuilder({
  view,
  readOnly = false,
  readOnlyNote,
}: {
  view: AdminView;
  readOnly?: boolean;
  readOnlyNote?: string;
}) {
  const [active, setActive] = useState(view.tracks[0]!.track);
  const [creating, setCreating] = useState(false);
  const track = view.tracks.find((t) => t.track === active) ?? view.tracks[0]!;

  return (
    <div className="flex flex-col gap-6">
      {readOnly && <ReadOnlyNote>{readOnlyNote}</ReadOnlyNote>}
      <div role="tablist" aria-label="Learning tracks" className="flex flex-wrap gap-2">
        {view.tracks.map((t) => (
          <button
            key={t.track}
            type="button"
            role="tab"
            aria-selected={t.track === active}
            onClick={() => {
              setActive(t.track);
              setCreating(false);
            }}
            className={cn(
              'rounded-full border px-4 py-2 text-label-md transition-colors',
              t.track === active
                ? 'border-primary bg-primary font-semibold text-on-primary'
                : 'border-outline-variant text-on-surface-variant hover:text-primary',
            )}
          >
            {t.label} ({t.modules.length})
          </button>
        ))}
      </div>
      <p className="text-label-md text-on-surface-variant">
        Every SYP who came through the {track.formLabel} form works through these modules in order.
      </p>
      {!readOnly && !creating && (
        <div>
          <Button onClick={() => setCreating(true)}>
            <Icon name="add" size={18} />
            New module
          </Button>
        </div>
      )}
      {creating && <NewModuleForm track={track} onDone={() => setCreating(false)} />}

      {track.modules.length === 0 && !creating ? (
        <Card>
          <EmptyState
            icon="school"
            title="No modules in this track yet"
            description="Create the first module, then add PDFs or links to videos and pages."
          />
        </Card>
      ) : (
        <ol className="flex flex-col gap-6">
          {track.modules.map((m, i) => (
            <li key={m.id}>
              <ModuleCard module={m} index={i} count={track.modules.length} readOnly={readOnly} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function GuidedModuleCard({
  module,
  index,
  mentees,
  readOnly,
}: {
  module: GuidedModule;
  index: number;
  mentees: Mentee[];
  readOnly: boolean;
}) {
  const { busy, run } = useMutate();
  const nameOf = (id: string) => mentees.find((m) => m.id === id)?.name ?? 'SYP';

  return (
    <Card className="flex flex-col gap-5">
      <StageHeading module={module} index={index} />
      {module.resources.length > 0 && (
        <ul className="flex flex-col divide-y divide-outline-variant/30">
          {module.resources.map((r) => (
            <li key={r.id} className="flex items-start gap-3 py-2">
              <ResourceIcon resource={r} />
              <ResourceText resource={r} />
            </li>
          ))}
        </ul>
      )}
      <section className="flex flex-col gap-3 border-t border-outline-variant/30 pt-4">
        <h4 className="text-label-md font-semibold text-primary">Your SYPs</h4>
        {module.progress.length === 0 ? (
          <p className="text-label-sm text-on-surface-variant">You have no SYPs this year yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-outline-variant/30">
            {module.progress.map((p) => {
              const state = STATE[p.state]!;
              const act = (action: string, message: string) =>
                run(() => api.post('/api/lms/progress', { moduleId: module.id, menteeId: p.menteeId, action }), message);
              return (
                <li key={p.menteeId} className="flex flex-wrap items-center gap-3 py-2">
                  <span className="min-w-[10rem] flex-1 text-label-md text-on-surface">{nameOf(p.menteeId)}</span>
                  <span className="text-label-sm text-on-surface-variant">
                    {p.resourcesDone}/{module.resources.length} done
                  </span>
                  <Chip tone={state.tone} icon={p.state === 'locked' ? 'lock' : p.state === 'completed' ? 'check_circle' : 'lock_open'}>
                    {state.label}
                    {p.state === 'open' && p.openedBy === 'mentor' ? ' · opened by a mentor' : ''}
                  </Chip>
                  {!readOnly && (
                    <div className="flex gap-1">
                      {p.state === 'locked' && (
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => act('unlock', 'Module opened')}>
                          Unlock
                        </Button>
                      )}
                      {p.state === 'open' && p.openedBy === 'mentor' && (
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => act('lock', 'Locked again')}>
                          Lock
                        </Button>
                      )}
                      {p.state !== 'completed' ? (
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => act('complete', 'Marked complete')}>
                          Mark complete
                        </Button>
                      ) : (
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => act('reopen', 'Reopened')}>
                          Reopen
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </Card>
  );
}

/** A mentor's view of their SYPs' track: where each SYP is, with unlock and sign-off. */
export function MentorTrack({ view, readOnly = false }: { view: MentorView; readOnly?: boolean }) {
  return (
    <div className="flex flex-col gap-6">
      {readOnly && <ReadOnlyNote />}
      <p className="text-label-md text-on-surface-variant">
        <span className="font-semibold text-primary">{view.label}</span> · {view.modules.length} module
        {view.modules.length === 1 ? '' : 's'} · {view.mentees.length} SYP{view.mentees.length === 1 ? '' : 's'}
      </p>
      {view.modules.length === 0 ? (
        <Card>
          <EmptyState icon="school" title="No modules in this track yet" description="The programme team adds the modules; they appear here as they do." />
        </Card>
      ) : (
        <ol className="flex flex-col gap-6">
          {view.modules.map((m, i) => (
            <li key={m.id}>
              <GuidedModuleCard module={m} index={i} mentees={view.mentees} readOnly={readOnly} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
