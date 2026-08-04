'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import type { AgendaItem } from '@/lib/types';

/** Next-session agenda — items toggle optimistically and new ones append inline. */
export function AgendaPanel({
  mentorshipId,
  items,
}: {
  mentorshipId: string;
  items: AgendaItem[];
}) {
  const [rows, setRows] = useState(items);
  const [draft, setDraft] = useState('');
  const [adding, setAdding] = useState(false);
  const { push } = useToast();

  async function toggle(item: AgendaItem) {
    const done = !item.done;
    setRows((current) => current.map((r) => (r.id === item.id ? { ...r, done } : r)));
    try {
      await api.patch(`/api/workspaces/${mentorshipId}/agenda`, { itemId: item.id, done });
    } catch {
      setRows((current) => current.map((r) => (r.id === item.id ? { ...r, done: !done } : r)));
      push('Could not update that agenda item', 'error');
    }
  }

  async function add(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setAdding(true);
    try {
      const item = await api.post<AgendaItem>(`/api/workspaces/${mentorshipId}/agenda`, { text });
      setRows((current) => [...current, item]);
      setDraft('');
      push('Agenda item added');
    } catch {
      push('Could not add that agenda item', 'error');
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {rows.map((item) => (
          <li key={item.id}>
            <Checkbox
              label={item.text}
              checked={item.done}
              strikeOnCheck
              onChange={() => toggle(item)}
            />
          </li>
        ))}
        {rows.length === 0 && (
          <li className="text-label-md font-normal text-on-surface-variant">
            No agenda items yet — add the first one below.
          </li>
        )}
      </ul>

      <form onSubmit={add} className="flex items-end gap-2">
        <Input
          label="New agenda item"
          placeholder="Add an agenda item"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          wrapperClassName="flex-1"
        />
        <Button type="submit" size="sm" variant="outline" loading={adding} disabled={!draft.trim()}>
          <Icon name="add" size={16} />
          Add
        </Button>
      </form>
    </div>
  );
}
