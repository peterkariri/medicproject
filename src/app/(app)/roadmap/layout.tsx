import type { ReactNode } from 'react';
import { RoadmapTabs } from '@/components/lms/RoadmapTabs';
import { getSession } from '@/lib/session';

export default async function RoadmapLayout({ children }: { children: ReactNode }) {
  const { role } = await getSession();
  return (
    <>
      <RoadmapTabs role={role} />
      {children}
    </>
  );
}
