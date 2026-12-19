import type { Metadata } from 'next';
import { requireRole } from '@/lib/auth/session';
import { MatchingConsole, type PoolEntry, type RankedMatch } from '@/components/matching/MatchingConsole';
import { Card } from '@/components/ui/Card';
import { Callout, EmptyState } from '@/components/ui/Feedback';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatTile } from '@/components/ui/StatTile';
import {
  getApprovedMatches,
  getMentorships,
  getPeopleByRole,
  getPerson,
  getCurrentMentorshipForMentee,
  scopeOf,
} from '@/lib/db';
import { activeLoad, rankMentors } from '@/lib/matching';
import { computeHealth } from '@/lib/health';
import { getSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Matching Engine' };

/** Mentees needing attention first: unpaired, then at-risk, then everyone else. */
function poolOrder(entry: PoolEntry): number {
  if (!entry.paired) return 0;
  if (entry.band === 'at-risk') return 1;
  if (entry.band === 'steady') return 2;
  return 3;
}

export default async function MatchingPage() {
  // The engine that ranks and assigns mentors is a coordinator tool. Mentors
  // and mentees never see it — only the pairing it produces, once approved.
  await requireRole(['coordinator', 'admin']);

  // A coordinator's mentor/mentee pool is their own programme — pairing
  // across programmes is refused outright at approval time (`approveMatch`),
  // so the shortlist should never have offered a cross-programme mentor to
  // begin with.
  const { role, user } = await getSession();
  const scope = scopeOf({ role, programmeId: user.programmeId });

  const mentorships = getMentorships(scope);
  const mentors = getPeopleByRole(scope, 'mentor');

  const pool: PoolEntry[] = getPeopleByRole(scope, 'mentee')
    .map((person) => {
      const mentorship = getCurrentMentorshipForMentee(person.id);
      const health = mentorship ? computeHealth(mentorship) : null;
      return {
        person,
        band: health?.band ?? null,
        bandLabel: health ? `${health.label} ${health.score}` : 'Unpaired',
        paired: Boolean(mentorship),
        activeMentorshipId: mentorship?.id ?? null,
      };
    })
    .sort((a, b) => poolOrder(a) - poolOrder(b) || a.person.name.localeCompare(b.person.name));

  const openCapacity = mentors.reduce(
    (sum, mentor) => sum + Math.max(0, (mentor.capacity ?? 4) - activeLoad(mentor.id, mentorships)),
    0,
  );
  const unpaired = pool.filter((p) => !p.paired).length;
  const approvedToday = getApprovedMatches().length;

  const first = pool[0];

  if (!first) {
    return (
      <Card>
        <EmptyState icon="diversity_3" title="No mentees in the pool" />
      </Card>
    );
  }

  const initialMatches: RankedMatch[] = rankMentors(first.person, mentors, mentorships, 4).map(
    (result) => ({ ...result, mentor: getPerson(result.mentorId) ?? null }),
  );

  const headline = initialMatches[0];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Matching Engine"
        description="Pair mentors and SYPs on focus area, shared interests, capacity and a working language — across borders."
      />

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Mentees in pool"
          value={pool.length}
          icon="group"
          caption={`${unpaired} awaiting a first pairing`}
          tone={unpaired > 0 ? 'info' : 'neutral'}
        />
        <StatTile
          label="Open mentor slots"
          value={openCapacity}
          icon="handshake"
          tone="success"
          caption={`Across ${mentors.length} active mentors`}
        />
        <StatTile
          label="Matches approved"
          value={approvedToday}
          icon="check_circle"
          caption="This session"
        />
        <StatTile
          label="Top compatibility"
          value={`${headline?.score ?? 0}%`}
          icon="auto_awesome"
          tone="info"
          caption={headline?.mentor ? `${first.person.name} → ${headline.mentor.name}` : '—'}
        />
      </div>

      {headline?.mentor && (
        <Callout
          eyebrow="High impact match pending"
          title={`Pairing ${first.person.name} with ${headline.mentor.name} lifts projected mentorship health by ${headline.projectedUplift}%`}
          icon="auto_awesome"
        >
          {headline.reasons[0]?.detail ??
            'Review the synthesis below before initiating the mentorship.'}
        </Callout>
      )}

      <MatchingConsole
        pool={pool}
        mentors={mentors}
        initialMenteeId={first.person.id}
        initialMatches={initialMatches}
      />
    </div>
  );
}
