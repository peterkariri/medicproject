import type { Metadata } from 'next';
import { requireRole } from '@/lib/auth/session';
import { AddPersonForm } from '@/components/admin/AddPersonForm';
import { PeopleManager } from '@/components/admin/PeopleManager';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { store } from '@/lib/data/store';
import { peopleRows } from '@/lib/people-admin';

export const metadata: Metadata = { title: 'People' };
export const dynamic = 'force-dynamic';

export default async function AdminPeoplePage() {
  const auth = await requireRole(['admin']);
  const people = await peopleRows();
  const years = (store.cohorts ?? []).map((c) => c.label).sort((a, b) => b.localeCompare(a));

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="People"
        description="Everyone on the platform, in every year and programme. Send or resend invites, block, unblock or delete — one person at a time or everyone ticked."
        actions={<AddPersonForm />}
      />
      <Card>
        <PeopleManager people={people} years={years} selfId={auth.account.personId} />
      </Card>
    </div>
  );
}
