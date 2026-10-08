'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { ApplicantImportModal } from '@/components/coordinator/ApplicantImportModal';

/**
 * Roster import from the admin console.
 *
 * The same modal the coordinator uses — the import endpoints are gated on
 * `programme.view`, which an admin already holds, so this is a second door to
 * one pipeline rather than a parallel implementation. It exists separately
 * from `CoordinatorHeaderActions` only because that component also carries
 * Run Matching and Export, which belong to the coordinator's workflow.
 */
export function ApplicantImportActions() {
  const [importRole, setImportRole] = useState<'mentor' | 'mentee' | null>(null);
  const router = useRouter();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button onClick={() => setImportRole('mentor')} variant="outline" size="sm">
        <Icon name="add" size={16} />
        Import mentors
      </Button>
      <Button onClick={() => setImportRole('mentee')} variant="outline" size="sm">
        <Icon name="add" size={16} />
        Import SYPs
      </Button>

      {importRole && (
        <ApplicantImportModal
          role={importRole}
          open={Boolean(importRole)}
          onClose={() => setImportRole(null)}
          onImportComplete={() => router.refresh()}
        />
      )}
    </div>
  );
}
