'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input, Select } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { dueLabel } from '@/lib/format';
import type { ActionItem, Person } from '@/lib/types';

/**
 * Action items with owner and due date. Completing one is a real engagement
 * signal server-side, so the page is refreshed to pick up the new health score.
 */
export function ActionItemsPanel({
  mentorshipId,
  items,
  participants,
}: {
  mentorshipId: string;
  items: ActionItem[];
  /** Only what the assignee picker shows: everything passed here is sent to the browser. */
  participants: Pick<Person, 'id' | 'name'>[];
}) {
  const [rows, setRows] = useState(items);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [assigneeId, setAssigneeId] = useState(participants[0]?.id ?? '');
  const [dueAt, setDueAt] = useState('');
  const [saving, setSaving] = useState(false);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const { push } = useToast();

  const nameFor = (id: string) => participants.find((p) => p.id === id)?.name ?? 'Unassigned';

  async function toggle(item: ActionItem) {
    const done = !item.done;
    setRows((current) => current.map((r) => (r.id === item.id ? { ...r, done } : r)));
    try {
      await api.patch(`/api/workspaces/${mentorshipId}/actions`, { itemId: item.id, done });
      startTransition(() => router.refresh());
    } catch {
      setRows((current) => current.map((r) => (r.id === item.id ? { ...r, done: !done } : r)));
      push('Could not update that action item', 'error');
    }
  }

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim() || !assigneeId) return;
    setSaving(true);
    try {
      const item = await api.post<ActionItem>(`/api/workspaces/${mentorshipId}/actions`, {
        text: text.trim(),
        assigneeId,
        dueAt: dueAt ? new Date(dueAt).toISOString() : null,
      });
      setRows((current) => [...current, item]);
      setText('');
      setDueAt('');
      setOpen(false);
      push('Action item added');
    } catch {
      push('Could not add that action item', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {rows.map((item) => {
          const due = dueLabel(item.dueAt);
          return (
            <li
              key={item.id}
              className="rounded-2xl border border-outline-variant/20 bg-surface p-3"
            >
              <Checkbox
                label={item.text}
                checked={item.done}
                strikeOnCheck
                onChange={() => toggle(item)}
                labelClassName="text-label-md"
              />
              <div className="ml-8 mt-1 flex flex-wrap items-center gap-3 text-label-sm font-normal">
                <span className="flex items-center gap-1 text-on-surface-variant">
                  <Icon name="person" size={14} />
                  {nameFor(item.assigneeId)}
                </span>
                <span
                  className={cn(
                    'flex items-center gap-1',
                    due.overdue && !item.done ? 'text-error' : 'text-on-surface-variant',
                  )}
                >
                  <Icon name={due.overdue && !item.done ? 'warning' : 'schedule'} size={14} />
                  {due.text}
                </span>
              </div>
            </li>
          );
        })}
        {rows.length === 0 && (
          <li className="text-label-md font-normal text-on-surface-variant">
            No open action items.
          </li>
        )}
      </ul>

      {open ? (
        <form
          onSubmit={add}
          className="flex flex-col gap-3 rounded-2xl border border-outline-variant/20 bg-surface p-4"
        >
          <Input
            label="Action"
            showLabel
            placeholder="What needs to happen?"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Owner"
              showLabel
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              options={participants.map((p) => ({ value: p.id, label: p.name }))}
            />
            <Input
              label="Due date"
              showLabel
              type="date"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" loading={saving} disabled={!text.trim()}>
              Add action item
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          <Icon name="add" size={16} />
          New action item
        </Button>
      )}
    </div>
  );
}
