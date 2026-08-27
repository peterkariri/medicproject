'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ExportButton } from '@/components/ui/ExportButton';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api-client';
import { MentorImportModal } from './MentorImportModal';
import { useRouter } from 'next/navigation';

interface BatchMatchResponse {
  matchedCount: number;
  remainingUnpaired: number;
  matches: { menteeName: string; mentorName: string; score: number }[];
}

export function CoordinatorHeaderActions() {
  const [importOpen, setImportOpen] = useState(false);
  const [matching, setMatching] = useState(false);
  const router = useRouter();
  const { push } = useToast();

  // Ties the pipeline together: import distributes new mentor records to
  // coordinators, this runs the matching engine over the mentees still
  // waiting — in the same strict application-queue order `matching/batch`
  // now guarantees via `appliedAt` — instead of that being a separate,
  // undiscoverable action.
  async function runMatching() {
    setMatching(true);
    try {
      const res = await api.post<BatchMatchResponse>('/api/matching/batch', {});
      push(
        res.matchedCount > 0
          ? `Matched ${res.matchedCount} mentee${res.matchedCount === 1 ? '' : 's'} in queue order.`
          : 'No unpaired mentees to match right now.',
        res.matchedCount > 0 ? 'success' : 'info',
      );
      router.refresh();
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Could not run matching.', 'error');
    } finally {
      setMatching(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      <ExportButton type="programme" />
      <Button onClick={runMatching} loading={matching} variant="outline" size="sm">
        <Icon name="diversity_3" size={16} />
        Run Matching
      </Button>
      <Button onClick={() => setImportOpen(true)} variant="primary" size="sm">
        <Icon name="add" size={16} />
        Import Mentors
      </Button>

      <MentorImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImportComplete={() => {
          router.refresh();
        }}
      />
    </div>
  );
}
