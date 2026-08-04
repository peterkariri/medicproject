'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { Textarea } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import { relativeTime } from '@/lib/format';

const AUTOSAVE_MS = 1200;

/**
 * Shared notes document with debounced autosave. The save status is explicit so
 * a clinician typing between cases can tell whether their edits are persisted.
 */
export function SharedNotes({
  mentorshipId,
  initialNotes,
  updatedAt,
}: {
  mentorshipId: string;
  initialNotes: string;
  updatedAt: string;
}) {
  const [value, setValue] = useState(initialNotes);
  const [status, setStatus] = useState<'saved' | 'dirty' | 'saving'>('saved');
  const [savedAt, setSavedAt] = useState(updatedAt);
  const timer = useRef<number | null>(null);
  const { push } = useToast();

  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  function change(next: string) {
    setValue(next);
    setStatus('dirty');
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void save(next), AUTOSAVE_MS);
  }

  async function save(next: string) {
    setStatus('saving');
    try {
      const updated = await api.patch<{ notesUpdatedAt: string }>(
        `/api/workspaces/${mentorshipId}`,
        { notes: next },
      );
      setSavedAt(updated.notesUpdatedAt);
      setStatus('saved');
    } catch {
      setStatus('dirty');
      push('Notes could not be saved', 'error');
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1 text-outline">
          <Icon name="format_bold" size={18} />
          <Icon name="format_list_bulleted" size={18} />
          <Icon name="attach_file" size={18} />
        </div>
        <span className="flex items-center gap-1.5 text-label-sm font-normal text-on-surface-variant">
          {status === 'saving' && <Icon name="refresh" size={14} />}
          {status === 'saved'
            ? `Saved ${relativeTime(savedAt)}`
            : status === 'saving'
              ? 'Saving…'
              : 'Unsaved changes'}
        </span>
      </div>
      <Textarea
        label="Shared notes"
        value={value}
        rows={12}
        onChange={(e) => change(e.target.value)}
        onBlur={() => status === 'dirty' && void save(value)}
        placeholder="Capture decisions, reading and follow-ups here…"
      />
    </div>
  );
}
