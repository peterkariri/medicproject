'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { BrandMark } from '@/components/marketing/BrandMark';
import type { Notification, Person, Role } from '@/lib/types';
import { ROLE_LABELS } from '@/lib/roles';
import { NotificationBell } from './NotificationBell';
import { ThemeToggle } from './ThemeToggle';
import { CohortSwitcher, type CohortSwitch } from './CohortSwitcher';

/**
 * Global utility bar.
 *
 * Each mockup repeats a search + notifications + avatar cluster inside its own
 * header. Hoisting it to one sticky bar keeps the cluster in a single place and
 * frees each page header for its own actions.
 */
export function AppTopBar({
  role,
  user,
  notifications,
  unread,
  cohortSwitch,
}: {
  role: Role;
  user: Person;
  notifications: Notification[];
  unread: number;
  cohortSwitch?: CohortSwitch;
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed) router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  }

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-outline-variant/30 bg-surface/80 px-gutter py-3 backdrop-blur-xl md:px-container-margin">
      {/* Mobile brand */}
      <div className="flex items-center gap-2 md:hidden">
        <BrandMark className="h-8 w-8" />
        <span className="text-body-lg font-bold tracking-tight text-primary">GHMP</span>
      </div>

      {/* Desktop search */}
      <form onSubmit={submit} role="search" className="hidden md:block">
        <div className="group relative">
          <label htmlFor="global-search" className="sr-only">
            Search people, mentorships and research
          </label>
          <Icon
            name="search"
            size={20}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-outline transition-colors group-focus-within:text-primary"
          />
          <input
            id="global-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search people, mentorships, research…"
            className="input-minimal w-72 pl-10 lg:w-96"
          />
        </div>
      </form>

      <div className="flex items-center gap-1 md:gap-2">
        {cohortSwitch && <CohortSwitcher {...cohortSwitch} />}
        <NotificationBell initialItems={notifications} initialUnread={unread} />
        <ThemeToggle className="hidden md:inline-flex" />
        <span
          className={`ml-1 hidden whitespace-nowrap text-right ${cohortSwitch ? 'xl:block' : 'lg:block'}`}
          title={`${user.name} — ${ROLE_LABELS[role]}`}
        >
          <span className="block text-label-md font-semibold leading-tight text-primary">
            {user.name}
          </span>
          <span className="block text-label-sm leading-tight text-on-surface-variant">
            {ROLE_LABELS[role]}
          </span>
        </span>
        <Avatar id={user.id} name={user.name} size="md" />
      </div>
    </header>
  );
}
