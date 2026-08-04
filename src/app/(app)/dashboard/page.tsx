import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { MenteeDashboard } from '@/components/dashboard/MenteeDashboard';
import { MentorDashboard } from '@/components/dashboard/MentorDashboard';
import { ROLE_HOME, getSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Dashboard' };

/**
 * `/dashboard` is the mentee and mentor console. Programme-side personas have
 * their own consoles, so they are sent home rather than shown an empty shell.
 */
export default async function DashboardPage() {
  const { role, user } = await getSession();

  if (role !== 'mentee' && role !== 'mentor') redirect(ROLE_HOME[role]);

  return role === 'mentee' ? <MenteeDashboard user={user} /> : <MentorDashboard user={user} />;
}
