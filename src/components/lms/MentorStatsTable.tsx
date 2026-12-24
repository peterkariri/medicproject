'use client';

import { Fragment, useMemo, useState } from 'react';
import { SearchInput } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { ProgressBar } from '@/components/ui/ProgressRing';
import { cn } from '@/lib/cn';
import type { MentorStat } from '@/lib/lms';

const pctText = (value: number | null) => (value === null ? '—' : `${value}%`);

/** Every mentor's numbers in one table, searchable, with each mentor's mentees on demand. */
export function MentorStatsTable({ mentors }: { mentors: MentorStat[] }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mentors
      .filter((m) => !q || m.name.toLowerCase().includes(q) || m.mentees.some((e) => e.name.toLowerCase().includes(q)))
      .sort((a, b) => (b.completionPct ?? -1) - (a.completionPct ?? -1) || a.name.localeCompare(b.name));
  }, [mentors, query]);

  return (
    <div className="flex flex-col gap-4">
      <SearchInput
        label="Search mentors or mentees"
        placeholder="Search mentors or mentees"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        wrapperClassName="max-w-sm"
      />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-label-md">
          <thead className="text-label-sm text-on-surface-variant">
            <tr className="border-b border-outline-variant/40">
              <th className="py-2 pr-3 font-semibold">Mentor</th>
              <th className="px-3 py-2 font-semibold">Mentees</th>
              <th className="px-3 py-2 font-semibold">Modules</th>
              <th className="w-48 px-3 py-2 font-semibold">Module completion</th>
              <th className="px-3 py-2 text-right font-semibold">Held</th>
              <th className="px-3 py-2 text-right font-semibold">Missed</th>
              <th className="px-3 py-2 text-right font-semibold">Planned</th>
              <th className="px-3 py-2 text-right font-semibold">Attendance</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="py-6 text-center text-on-surface-variant">No mentors match.</td>
              </tr>
            )}
            {rows.map((m) => {
              const expanded = open === m.mentorId;
              return (
                <Fragment key={m.mentorId}>
                  <tr className="border-b border-outline-variant/20">
                    <td className="py-2.5 pr-3">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => setOpen(expanded ? null : m.mentorId)}
                        className="flex items-center gap-1.5 whitespace-nowrap text-left font-semibold text-primary hover:underline"
                        disabled={m.mentees.length === 0}
                      >
                        <Icon name="expand_more" size={18} className={cn('transition-transform', expanded ? 'rotate-0' : '-rotate-90', m.mentees.length === 0 && 'opacity-0')} />
                        {m.name}
                      </button>
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">{m.menteeCount}</td>
                    <td className="px-3 py-2.5 tabular-nums">{m.moduleCount}</td>
                    <td className="px-3 py-2.5">
                      {m.completionPct === null ? (
                        <span className="whitespace-nowrap text-on-surface-variant">No modules yet</span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <ProgressBar value={m.completionPct} label={`${m.name} module completion`} barClassName="bg-primary" className="flex-1" />
                          <span className="w-10 text-right font-semibold tabular-nums">{m.completionPct}%</span>
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{m.attendance.held}</td>
                    <td className={cn('px-3 py-2.5 text-right tabular-nums', m.attendance.missed > 0 && 'font-semibold text-error')}>{m.attendance.missed}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{m.attendance.planned}</td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{pctText(m.attendance.rate)}</td>
                  </tr>
                  {expanded && (
                    <tr className="bg-surface-container-low/60">
                      <td colSpan={8} className="px-8 py-3">
                        <table className="w-full text-label-sm">
                          <thead className="text-on-surface-variant">
                            <tr>
                              <th className="py-1 font-semibold">Mentee</th>
                              <th className="py-1 font-semibold">Modules done</th>
                              <th className="py-1 font-semibold">Completion</th>
                              <th className="py-1 text-right font-semibold">Sessions held</th>
                            </tr>
                          </thead>
                          <tbody>
                            {m.mentees.map((e) => (
                              <tr key={e.menteeId}>
                                <td className="py-1 text-on-surface">{e.name}</td>
                                <td className="py-1 tabular-nums">{e.modulesCompleted}/{e.modulesShared}</td>
                                <td className="py-1 tabular-nums">{pctText(e.completionPct)}</td>
                                <td className="py-1 text-right tabular-nums">{e.sessionsHeld}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
