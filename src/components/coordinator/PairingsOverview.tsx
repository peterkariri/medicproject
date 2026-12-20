import Link from 'next/link';
import { Card, CardHeader } from '@/components/ui/Card';
import { Chip, HealthChip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/Feedback';
import { CATEGORIES, categoryOf } from '@/lib/categories';
import {
  getCurrentMentorshipForMentee,
  getMentorships,
  getPeopleByRole,
  getPerson,
  getUpcomingMeetings,
  type ProgrammeScope,
} from '@/lib/db';
import { formatDateTime, relativeTime } from '@/lib/format';
import { computeHealth } from '@/lib/health';

const SHOWN = 40;

/**
 * The coordinator's view of the year: per category, how many SYPs and mentors
 * there are, how many are matched, and — the part that says whether the
 * mentorship is actually happening — which pairs have a session booked.
 */
export function PairingsOverview({ scope }: { scope: ProgrammeScope }) {
  const mentees = getPeopleByRole(scope, 'mentee').filter((p) => !p.blockedAt);
  const mentors = getPeopleByRole(scope, 'mentor').filter((p) => !p.blockedAt);
  const pairs = getMentorships(scope).filter((m) => m.status === 'active');

  const rows = pairs
    .map((m) => {
      const next = getUpcomingMeetings([m.id], 1)[0];
      return {
        m,
        mentee: getPerson(m.menteeId),
        mentor: getPerson(m.mentorId),
        next,
        health: computeHealth(m),
      };
    })
    // Pairs with nothing booked first: they are the ones to chase.
    .sort(
      (a, b) =>
        Number(Boolean(a.next)) - Number(Boolean(b.next)) ||
        a.m.sessionsCompleted - b.m.sessionsCompleted ||
        (a.mentee?.name ?? '').localeCompare(b.mentee?.name ?? ''),
    );

  const allSummary = CATEGORIES.map((c) => {
    const inCat = <T extends { category?: 'general' | 'wmw' | null; programmeId?: string }>(p: T) =>
      categoryOf(p) === c.id;
    const syps = mentees.filter(inCat);
    const paired = syps.filter((p) => getCurrentMentorshipForMentee(p.id)).length;
    const catRows = rows.filter((r) => r.mentee && inCat(r.mentee));
    return {
      ...c,
      syps: syps.length,
      mentors: mentors.filter(inCat).length,
      paired,
      unpaired: syps.length - paired,
      booked: catRows.filter((r) => r.next).length,
      pairs: catRows.length,
    };
  });

  // A coordinator usually runs one programme; don't show an empty box for the other.
  const withPeople = allSummary.filter((c) => c.syps + c.mentors > 0);
  const summary = withPeople.length > 0 ? withPeople : allSummary;

  return (
    <Card>
      <CardHeader
        title="This year's pairings"
        icon="handshake"
        subtitle="Who is matched, and which pairs have a session booked"
        action={
          <Link
            href="/matching"
            className="text-label-sm text-on-surface-variant hover:text-primary"
          >
            Matching →
          </Link>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        {summary.map((s) => (
          <div key={s.id} className="rounded-2xl border border-outline-variant/20 bg-surface p-4">
            <p className="mb-3 text-label-md font-semibold text-primary">{s.label}</p>
            <dl className="grid grid-cols-3 gap-3 text-center">
              <Stat label="SYPs" value={s.syps} />
              <Stat label="Mentors" value={s.mentors} />
              <Stat label="Matched" value={s.paired} />
              <Stat label="Not matched" value={s.unpaired} warn={s.unpaired > 0} />
              <Stat label="Session booked" value={s.booked} />
              <Stat
                label="Nothing booked"
                value={s.pairs - s.booked}
                warn={s.pairs - s.booked > 0}
              />
            </dl>
          </div>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon="diversity_3"
          title="No pairings yet"
          description="Run matching once SYPs and mentors are uploaded for this year."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-label-md">
            <thead className="text-label-sm text-on-surface-variant">
              <tr className="border-b border-outline-variant/20">
                <th className="py-2 pr-3 font-normal">SYP</th>
                <th className="py-2 pr-3 font-normal">Mentor</th>
                <th className="py-2 pr-3 font-normal">Next session</th>
                <th className="py-2 pr-3 font-normal">Sessions done</th>
                <th className="py-2 font-normal">Health</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, SHOWN).map(({ m, mentee, mentor, next, health }) => (
                <tr key={m.id} className="border-b border-outline-variant/10 align-top">
                  <td className="py-2 pr-3">
                    <span className="font-semibold text-primary">{mentee?.name ?? '—'}</span>
                    {mentee && categoryOf(mentee) === 'wmw' && (
                      <Chip tone="info" className="ml-2">
                        WMW
                      </Chip>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-on-surface-variant">{mentor?.name ?? '—'}</td>
                  <td className="py-2 pr-3" suppressHydrationWarning>
                    {next ? (
                      formatDateTime(next.startsAt)
                    ) : (
                      <span className="text-error">
                        Nothing booked · active {relativeTime(m.lastActivityAt)}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3">
                    {m.sessionsCompleted}/{m.sessionsPlanned}
                  </td>
                  <td className="py-2">
                    <HealthChip band={health.band} label={`${health.score}`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > SHOWN && (
            <p className="mt-3 text-label-sm text-on-surface-variant">
              Showing {SHOWN} of {rows.length} pairs, those with nothing booked first.
            </p>
          )}
        </div>
      )}
    </Card>
  );
}

function Stat({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-label-sm font-normal text-on-surface-variant">{label}</dt>
      <dd className={`text-body-lg font-semibold ${warn ? 'text-error' : 'text-primary'}`}>
        {value}
      </dd>
    </div>
  );
}
