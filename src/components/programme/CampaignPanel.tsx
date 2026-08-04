'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Input, Select } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import { relativeTime } from '@/lib/format';
import type { Campaign, Specialty } from '@/lib/types';

export interface CampaignRow extends Campaign {
  createdByName: string;
}

const SPECIALTIES: (Specialty | 'All specialties')[] = [
  'All specialties',
  'Neurology',
  'Cardiology',
  'Internal Medicine',
  'Surgery',
  'Pediatrics',
  'Oncology',
  'Psychiatry',
  'Emergency Medicine',
  'Global Health',
];

/**
 * Recruitment drives. This is what the "Start Campaign" action on the specialty
 * gap insight actually does — it records a target and keeps it on the console
 * until the coordinator closes it.
 */
export function CampaignPanel({ initialCampaigns }: { initialCampaigns: CampaignRow[] }) {
  const [rows, setRows] = useState(initialCampaigns);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('Neurology mentor recruitment');
  const [specialty, setSpecialty] = useState<Specialty | 'All specialties'>('Neurology');
  const [target, setTarget] = useState('15');
  const [note, setNote] = useState('Close the predicted 15% mentor deficit before match season.');
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const { push } = useToast();

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const campaign = await api.post<CampaignRow>('/api/campaigns', {
        title: title.trim(),
        specialty,
        target: Number(target) || 10,
        note: note.trim(),
      });
      setRows((current) => [campaign, ...current]);
      setOpen(false);
      push('Campaign started');
      startTransition(() => router.refresh());
    } catch {
      push('Could not start that campaign', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function close(id: string) {
    try {
      await api.patch('/api/campaigns', { id });
      setRows((current) =>
        current.map((c) => (c.id === id ? { ...c, status: 'closed' as const } : c)),
      );
      push('Campaign closed');
    } catch {
      push('Could not close that campaign', 'error');
    }
  }

  return (
    <Card>
      <CardHeader
        title="Recruitment campaigns"
        icon="local_fire_department"
        subtitle="Started from specialty-gap insights"
        action={
          !open && (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Icon name="add" size={16} />
              Start campaign
            </Button>
          )
        }
      />

      {open && (
        <form
          onSubmit={create}
          className="mb-6 flex flex-col gap-4 rounded-2xl border border-outline-variant/30 bg-surface p-5"
        >
          <Input
            label="Campaign title"
            showLabel
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Specialty"
              showLabel
              value={specialty}
              onChange={(event) => setSpecialty(event.target.value as Specialty)}
              options={SPECIALTIES.map((s) => ({ value: s, label: s }))}
            />
            <Input
              label="Mentors needed"
              showLabel
              type="number"
              min={1}
              value={target}
              onChange={(event) => setTarget(event.target.value)}
            />
          </div>
          <Input
            label="Note"
            showLabel
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <div className="flex gap-2">
            <Button type="submit" loading={busy} disabled={!title.trim()}>
              Launch campaign
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {rows.length === 0 ? (
        <EmptyState
          icon="local_fire_department"
          title="No campaigns running"
          description="Start one when a specialty gap appears in the insights above."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((campaign) => (
            <li
              key={campaign.id}
              className="flex flex-wrap items-center gap-4 rounded-2xl border border-outline-variant/20 bg-surface p-4"
            >
              <div className="min-w-[14rem] flex-1">
                <p className="text-label-md font-semibold text-primary">{campaign.title}</p>
                <p className="text-label-sm text-on-surface-variant">
                  {campaign.note || `${campaign.specialty} recruitment`}
                </p>
              </div>
              <Chip tone="info">{campaign.specialty}</Chip>
              <Chip>{campaign.target} mentors</Chip>
              <Chip tone={campaign.status === 'running' ? 'success' : 'neutral'}>
                {campaign.status}
              </Chip>
              <span className="text-label-sm text-on-surface-variant">
                {campaign.createdByName} · {relativeTime(campaign.createdAt)}
              </span>
              {campaign.status === 'running' && (
                <Button size="sm" variant="outline" onClick={() => close(campaign.id)}>
                  Close
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
