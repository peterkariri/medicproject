import { type RouteContext } from '@/lib/api';
import { guard, noSuchRecord } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { canReadPrivate } from '@/lib/auth/access';
import { getMeeting, getMentorship, getPerson } from '@/lib/db';
import { eventFromMeeting, toIcs } from '@/lib/meeting-links';

/**
 * GET /api/meetings/[id]/calendar — the session as a downloadable .ics invite.
 *
 * Works with every calendar client, needs no Google account and no OAuth. The
 * file carries a 30-minute VALARM, so the reminder comes from the user's own
 * calendar rather than from us.
 */
export const GET = withStore(async (_request: Request, ctx: RouteContext<{ id: string }>) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const meeting = getMeeting(id);
  if (!meeting) return noSuchRecord('meeting');

  // Participants only. Programme oversight can see that a pairing meets and how
  // often — that is what the health score is built on — but an invite is an
  // artifact for the people actually attending, so it stops at the pair.
  const mentorship = getMentorship(meeting.mentorshipId);
  if (!mentorship || !canReadPrivate(auth.auth, mentorship)) return noSuchRecord('meeting');

  const mentor = getPerson(mentorship.mentorId);
  const mentee = getPerson(mentorship.menteeId);

  const description = [
    mentorship.track,
    mentor && mentee ? `${mentor.name} and ${mentee.name}` : null,
    meeting.joinUrl ? `Join: ${meeting.joinUrl}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const ics = toIcs(eventFromMeeting(meeting, { description }));

  return new Response(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="ghmp-session-${meeting.id}.ics"`,
      'Cache-Control': 'no-store',
    },
  });
});
