'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { Input, Select } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import type { ProjectStage, ResearchProject } from '@/lib/types';

const STAGES: ProjectStage[] = [
  'IRB Pending',
  'Data Collection',
  'Analysis',
  'Drafting',
  'Under Review',
  'Published',
];

/** Registers a new protocol against the signed-in researcher. */
export function NewProjectForm({ ownerId }: { ownerId: string }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [stage, setStage] = useState<ProjectStage>('IRB Pending');
  const [saving, setSaving] = useState(false);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const { push } = useToast();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await api.post<ResearchProject>('/api/research', { ownerId, title: title.trim(), stage });
      push('Protocol registered');
      setTitle('');
      setOpen(false);
      startTransition(() => router.refresh());
    } catch {
      push('Could not create that project', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Icon name="add" size={18} />
        New Project
      </Button>

      <Drawer open={open} onClose={() => setOpen(false)} title="Register a new protocol">
        <form onSubmit={submit} className="flex flex-col gap-5">
          <Input
            label="Project title"
            showLabel
            placeholder="e.g. Sepsis prediction in resource-limited ICUs"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
          />
          <Select
            label="Current stage"
            showLabel
            value={stage}
            onChange={(e) => setStage(e.target.value as ProjectStage)}
            options={STAGES.map((s) => ({ value: s, label: s }))}
          />
          <div className="flex gap-2">
            <Button type="submit" loading={saving} disabled={!title.trim()}>
              Create project
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </Drawer>
    </>
  );
}
