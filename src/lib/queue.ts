import type { QueueRow } from '@/components/programme/InterventionQueue';
import { getAtRiskMentorships, getPerson, type ProgrammeScope } from './db';
import { riskSummary } from './health';
import type { IconName } from '@/components/ui/Icon';

/** Icon that matches the dominant risk signal, per the coordinator mockup. */
function summaryIcon(summary: string): IconName {
  if (summary.startsWith('Flagged')) return 'warning';
  if (summary.includes('missed')) return 'event_busy';
  if (summary.includes('inactive')) return 'schedule';
  return 'priority_high';
}

/** Shapes the at-risk pairs into rows for the shared intervention queue. */
export function interventionRows(scope: ProgrammeScope, limit?: number): QueueRow[] {
  const rows = getAtRiskMentorships(scope).map(({ mentorship, health }) => {
    const mentor = getPerson(mentorship.mentorId);
    const mentee = getPerson(mentorship.menteeId);
    const summary = riskSummary(mentorship, health);
    return {
      mentorshipId: mentorship.id,
      pairLabel: `${mentor?.name ?? 'Mentor'} & ${mentee?.name ?? 'Mentee'}`,
      track: mentorship.track,
      score: health.score,
      band: health.band,
      summary,
      summaryIcon: summaryIcon(summary),
    };
  });

  return limit ? rows.slice(0, limit) : rows;
}
