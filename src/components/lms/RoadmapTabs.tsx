'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from '@/components/ui/Icon';
import type { Role } from '@/lib/types';

/** The Career Roadmap area's tabs: the roadmap itself, plus learning modules or mentor stats by role. */
export function RoadmapTabs({ role }: { role: Role }) {
  const pathname = usePathname();
  const tabs: { href: string; label: string; icon: IconName }[] = [
    { href: '/roadmap', label: 'Roadmap', icon: 'map' },
  ];
  if (role === 'mentor') tabs.push({ href: '/roadmap/learning', label: 'Learning track', icon: 'school' });
  if (role === 'admin' || role === 'coordinator') {
    tabs.push({ href: '/roadmap/learning', label: 'Learning tracks', icon: 'school' });
  }
  if (role === 'mentee') tabs.push({ href: '/roadmap/learning', label: 'Learning path', icon: 'school' });
  if (role === 'coordinator' || role === 'admin') {
    tabs.push({ href: '/roadmap/stats', label: 'Mentor stats', icon: 'bar_chart' });
  }
  if (tabs.length < 2) return null;

  return (
    <nav aria-label="Career Roadmap" className="-mt-2 mb-6 flex gap-1 border-b border-outline-variant/40">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              '-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-label-md transition-colors',
              active
                ? 'border-primary font-semibold text-primary'
                : 'border-transparent text-on-surface-variant hover:text-primary',
            )}
          >
            <Icon name={tab.icon} size={18} />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
