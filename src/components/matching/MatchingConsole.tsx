'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Chip, HealthChip } from '@/components/ui/Chip';
import { Drawer } from '@/components/ui/Drawer';
import { Input, SearchInput, Select } from '@/components/ui/Field';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { ProgressBar, ProgressRing } from '@/components/ui/ProgressRing';
import { useToast } from '@/components/ui/Toast';
import { ApiError, api } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import type { HealthBand, MatchResult, Person } from '@/lib/types';

export interface PoolEntry {
  person: Person;
  band: HealthBand | null;
  bandLabel: string;
  paired: boolean;
  /** The mentee's current mentorship, if any — reassignment needs this, not just the boolean. */
  activeMentorshipId: string | null;
}

export interface RankedMatch extends MatchResult {
  mentor: Person | null;
}

interface MatchesPayload {
  mentee: Person;
  items: RankedMatch[];
}

/**
 * Mentorship-officer console: the mentee pool on the left, the AI recommendation
 * and its reasoning on the right. Selecting a mentee re-ranks server-side so the
 * scores always reflect live mentor capacity.
 */
export function MatchingConsole({
  pool,
  mentors,
  initialMenteeId,
  initialMatches,
}: {
  pool: PoolEntry[];
  mentors: Person[];
  initialMenteeId: string;
  initialMatches: RankedMatch[];
}) {
  const [selectedId, setSelectedId] = useState(initialMenteeId);
  const [matches, setMatches] = useState<RankedMatch[]>(initialMatches);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [approving, setApproving] = useState(false);
  const [query, setQuery] = useState('');
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideMentorId, setOverrideMentorId] = useState(mentors[0]?.id ?? '');
  const [overrideNote, setOverrideNote] = useState('');
  const [, startTransition] = useTransition();
  const router = useRouter();
  const { push } = useToast();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pool;
    return pool.filter(
      (entry) =>
        entry.person.name.toLowerCase().includes(q) ||
        entry.person.specialty.toLowerCase().includes(q) ||
        entry.person.interests.some((i) => i.toLowerCase().includes(q)),
    );
  }, [pool, query]);

  const load = useCallback(
    async (menteeId: string) => {
      setLoading(true);
      try {
        const data = await api.get<MatchesPayload>(`/api/matches?menteeId=${menteeId}&limit=4`);
        setMatches(data.items);
        setActiveIndex(0);
      } catch {
        push('Could not load recommendations', 'error');
      } finally {
        setLoading(false);
      }
    },
    [push],
  );

  useEffect(() => {
    if (selectedId !== initialMenteeId) void load(selectedId);
  }, [selectedId, initialMenteeId, load]);

  const menteeEntry = pool.find((p) => p.person.id === selectedId);
  const mentee = menteeEntry?.person;
  const match = matches[activeIndex];
  const alternates = matches.filter((_, i) => i !== activeIndex);

  /**
   * Straight approval of the engine's own shortlist never reassigns — a
   * mentee who already has an active mentorship needs the deliberate override
   * path below, with a stated reason, not a stray click on a recommendation.
   */
  async function approve() {
    if (!match?.mentor || !mentee) return;
    setApproving(true);
    try {
      await api.post('/api/matches', {
        menteeId: mentee.id,
        mentorId: match.mentor.id,
        score: match.score,
      });
      push(`${mentee.name} matched with ${match.mentor.name}`);
      await load(mentee.id);
      startTransition(() => router.refresh());
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Could not approve that match', 'error');
    } finally {
      setApproving(false);
    }
  }

  /**
   * Coordinator-chosen pairing that ignores the ranked shortlist. When the
   * mentee already has an active mentorship, this is also the reassignment
   * path: the required reason doubles as the record of *why* they're being
   * moved, and the old mentorship closes as part of the same approval rather
   * than being left running alongside a new one.
   */
  async function approveManual() {
    if (!mentee || !overrideMentorId) return;
    setApproving(true);
    try {
      await api.post('/api/matches', {
        menteeId: mentee.id,
        mentorId: overrideMentorId,
        score: 0,
        // Recorded against the decision. The field was already collected here
        // and then discarded, which meant every override looked unexplained in
        // the audit trail.
        overrideReason: overrideNote.trim(),
        reassignFromMentorshipId: menteeEntry?.activeMentorshipId ?? undefined,
      });
      const mentor = mentors.find((m) => m.id === overrideMentorId);
      push(
        `${mentee.name} paired with ${mentor?.name ?? 'the selected mentor'} by manual override`,
      );
      setOverrideOpen(false);
      setOverrideNote('');
      await load(mentee.id);
      startTransition(() => router.refresh());
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Could not create that pairing', 'error');
    } finally {
      setApproving(false);
    }
  }

  const [batching, setBatching] = useState(false);

  async function runBatchMatching() {
    setBatching(true);
    try {
      const res = await api.post<{
        matchedCount: number;
        remainingUnpaired: number;
        matches: { menteeName: string; mentorName: string; score: number }[];
      }>('/api/matching/batch');
      push(`Ordered Batch Matching complete: ${res.matchedCount} mentees paired!`, 'success');
      startTransition(() => router.refresh());
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Batch matching failed.', 'error');
    } finally {
      setBatching(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
      {/* Mentee pool */}
      <Card className="h-fit lg:sticky lg:top-6">
        <CardHeader
          size="sm"
          icon="group"
          title="Mentee Pool"
          subtitle={`${filtered.length} of ${pool.length} shown`}
        />
        <SearchInput
          label="Search the mentee pool"
          placeholder="Name, specialty or interest"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          wrapperClassName="mb-4"
        />
        {filtered.length === 0 ? (
          <EmptyState icon="search" title="No mentees match that search" />
        ) : (
          <ul className="custom-scrollbar flex max-h-[26rem] flex-col gap-2 overflow-y-auto pr-1">
            {filtered.map(({ person, band, bandLabel, paired }) => {
              const active = person.id === selectedId;
              return (
                <li key={person.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(person.id)}
                    aria-current={active}
                    className={cn(
                      'w-full rounded-2xl border p-3 text-left transition-colors',
                      active
                        ? 'border-primary/30 bg-primary-fixed/25'
                        : 'border-outline-variant/20 bg-surface hover:bg-surface-container-high',
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <Avatar name={person.name} id={person.id} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-label-md font-semibold text-primary">
                          {person.name}
                        </p>
                        <p className="truncate text-label-sm font-normal text-on-surface-variant">
                          {person.stage} · {person.specialty}
                        </p>
                      </div>
                      {band ? (
                        <HealthChip band={band} label={bandLabel} />
                      ) : (
                        <Chip tone="neutral">Unpaired</Chip>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {person.interests.slice(0, 2).map((interest) => (
                        <Chip key={interest} tone="neutral">
                          {interest}
                        </Chip>
                      ))}
                      {paired && <Chip tone="primary">Active pairing</Chip>}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* Recommendation */}
      <div className="flex flex-col gap-6">
        {loading ? (
          <Card className="flex flex-col gap-4">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-24 w-full" />
          </Card>
        ) : !match || !match.mentor || !mentee ? (
          <Card>
            <EmptyState
              icon="diversity_3"
              title="No mentor recommendations"
              description="Every mentor is at capacity or no profile meets the minimum alignment."
            />
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader
                icon="auto_awesome"
                title="AI Match Recommendation"
                subtitle={`Projected mentorship uplift of ${match.projectedUplift}% for ${mentee.name}`}
                action={<Chip tone="primary">{match.score}% compatibility</Chip>}
              />

              <div className="flex flex-col gap-6 md:flex-row md:items-center">
                <ProgressRing
                  value={match.score}
                  size={128}
                  strokeWidth={10}
                  label={`Compatibility score ${match.score} percent`}
                >
                  <span className="text-headline-md text-primary">{match.score}%</span>
                  <span className="mt-1 text-label-sm font-normal text-on-surface-variant">
                    Compatibility
                  </span>
                </ProgressRing>

                <div className="flex flex-1 flex-wrap items-center gap-4">
                  <PersonPill person={mentee} caption="Mentee" />
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary-container/40 text-secondary">
                    <Icon name="handshake" size={20} />
                  </span>
                  <PersonPill person={match.mentor} caption={match.mentor.title} />
                </div>
              </div>

              <div className="mt-6 rounded-2xl border border-outline-variant/20 bg-surface p-5">
                <h4 className="mb-4 flex items-center gap-2 text-label-md font-semibold uppercase tracking-wider text-on-surface-variant">
                  <Icon name="psychology" size={18} />
                  Synthesis
                </h4>
                <ul className="flex flex-col gap-4">
                  {match.reasons.map((reason) => (
                    <li key={reason.title} className="flex gap-3">
                      <Icon name="check_circle" size={20} className="mt-0.5 text-secondary" filled />
                      <div>
                        <p className="text-label-md font-semibold text-primary">{reason.title}</p>
                        <p className="text-label-md font-normal text-on-surface-variant">
                          {reason.detail}
                        </p>
                      </div>
                    </li>
                  ))}
                  {match.reasons.length === 0 && (
                    <li className="text-label-md font-normal text-on-surface-variant">
                      No strong alignment signals — review this pairing manually.
                    </li>
                  )}
                </ul>

                {match.concerns.length > 0 && (
                  <ul className="mt-5 flex flex-col gap-2 border-t border-outline-variant/20 pt-4">
                    {match.concerns.map((concern) => (
                      <li
                        key={concern}
                        className="flex items-start gap-2 text-label-md font-normal text-on-risk-container"
                      >
                        <Icon name="warning" size={18} className="mt-0.5 text-risk" />
                        {concern}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-6">
                <div className="mb-1 flex justify-between text-label-sm">
                  <span className="text-on-surface-variant">
                    {match.mentor.name} workload capacity
                  </span>
                  <span className="text-primary">
                    {match.capacityUsed} / {match.capacityTotal} active mentees
                  </span>
                </div>
                <ProgressBar
                  value={(match.capacityUsed / Math.max(1, match.capacityTotal)) * 100}
                  height="md"
                  barClassName={
                    match.capacityUsed >= match.capacityTotal ? 'bg-error' : 'bg-primary'
                  }
                  label="Mentor capacity"
                />
              </div>

              {menteeEntry?.paired && (
                <p className="mt-4 flex items-start gap-2 rounded-2xl border border-outline-variant/30 bg-surface-container p-3 text-label-md text-on-surface-variant">
                  <Icon name="info" size={16} className="mt-0.5 shrink-0" />
                  {mentee.name} already has an active mentorship. Approving here would leave two
                  active pairings running at once — use Manual Override to reassign instead, which
                  closes the current one and records why.
                </p>
              )}

              <div className="mt-6 flex flex-wrap gap-3">
                <Button
                  onClick={approve}
                  loading={approving}
                  disabled={
                    approving || match.capacityUsed >= match.capacityTotal || menteeEntry?.paired
                  }
                >
                  <Icon name="handshake" size={18} />
                  Approve &amp; Initiate Match
                </Button>
                <Button variant="outline" onClick={runBatchMatching} loading={batching} disabled={batching}>
                  <Icon name="auto_awesome" size={18} />
                  Auto-Match All (Queue Order)
                </Button>
                <Button variant="outline" onClick={() => setOverrideOpen(true)}>
                  <Icon name="edit" size={18} />
                  Manual Override
                </Button>
              </div>
            </Card>

            <Drawer
              open={overrideOpen}
              onClose={() => setOverrideOpen(false)}
              title="Manual override"
              description={
                menteeEntry?.paired
                  ? `Reassign ${mentee.name} to a different mentor. Their current mentorship closes automatically.`
                  : `Pair ${mentee.name} with a mentor of your choosing.`
              }
            >
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void approveManual();
                }}
                className="flex flex-col gap-5"
              >
                <Select
                  label="Mentor"
                  showLabel
                  value={overrideMentorId}
                  onChange={(event) => setOverrideMentorId(event.target.value)}
                  options={mentors.map((m) => ({
                    value: m.id,
                    label: `${m.name} — ${m.specialty}`,
                  }))}
                />
                <Input
                  label="Reason for the override (required)"
                  showLabel
                  required
                  value={overrideNote}
                  onChange={(event) => setOverrideNote(event.target.value)}
                  placeholder="e.g. mentee requested this mentor after a rotation"
                />
                <p className="flex items-start gap-2 rounded-2xl border border-risk/30 bg-risk-container/50 p-3 text-label-md text-on-risk-container">
                  <Icon name="warning" size={18} className="mt-0.5 shrink-0" />
                  Overrides bypass the compatibility score. The pairing still opens a workspace and
                  starts health tracking immediately.
                </p>
                <div className="flex gap-2">
                  <Button
                    type="submit"
                    loading={approving}
                    // A reason is required, not optional: an unexplained
                    // override is indistinguishable from bias when the
                    // programme is audited.
                    disabled={!overrideMentorId || !overrideNote.trim()}
                  >
                    Create pairing
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setOverrideOpen(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            </Drawer>

            {alternates.length > 0 && (
              <Card>
                <CardHeader size="sm" icon="sort" title="Alternate mentors" />
                <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {alternates.map((alt) => {
                    const index = matches.indexOf(alt);
                    return (
                      <li key={alt.mentorId}>
                        <button
                          type="button"
                          onClick={() => setActiveIndex(index)}
                          className="flex w-full items-center gap-3 rounded-2xl border border-outline-variant/20 bg-surface p-4 text-left transition-colors hover:bg-surface-container-high"
                        >
                          <Avatar name={alt.mentor?.name ?? '—'} id={alt.mentorId} size="sm" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-label-md font-semibold text-primary">
                              {alt.mentor?.name}
                            </p>
                            <p className="truncate text-label-sm font-normal text-on-surface-variant">
                              {alt.mentor?.specialty} · {alt.capacityUsed}/{alt.capacityTotal} load
                            </p>
                          </div>
                          <Chip tone={alt.score >= 80 ? 'success' : 'neutral'}>{alt.score}%</Chip>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function PersonPill({ person, caption }: { person: Person; caption: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={person.name} id={person.id} size="lg" ring />
      <div className="min-w-0">
        <p className="truncate text-body-md font-semibold text-primary">{person.name}</p>
        <p className="truncate text-label-sm font-normal text-on-surface-variant">{caption}</p>
      </div>
    </div>
  );
}
