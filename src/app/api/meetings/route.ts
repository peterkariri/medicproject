import { badRequest, conflict, created, ok } from '@/lib/api';
import { guard, guardMentorship } from '@/lib/api-auth';
import { readJson } from '@/lib/api';
import { canReadMentorship } from '@/lib/auth/access';
import { getMeetings, getMentorship, getPerson, getUpcomingMeetings, scheduleMeeting } from '@/lib/db';
import type { Meeting } from '@/lib/types';
import { withStore } from '@/lib/api-scope';

function decorate(m: Meeting) {
  const mentorship = getMentorship(m.mentorshipId);
  return {
    ...m,
    track: mentorship?.track ?? null,
    mentor: mentorship ? (getPerson(mentorship.mentorId) ?? null) : null,
    mentee: mentorship ? (getPerson(mentorship.menteeId) ?? null) : null,
  };
}

/** GET /api/meetings?mentorshipIds=a,b&limit=… */
export const GET = withStore(async (request: Request) => {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const idsParam = url.searchParams.get('mentorshipIds');
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? '10') || 10, 1), 100);

  const rows = idsParam
    ? getUpcomingMeetings(idsParam.split(',').filter(Boolean), limit)
    : getMeetings();

  // A meeting reveals who is paired with whom and when they meet, so filter to
  // the pairings this caller may see rather than trusting the id list.
  const visible = rows.filter((m) => {
    const mentorship = getMentorship(m.mentorshipId);
    return mentorship ? canReadMentorship(auth.auth, mentorship) : false;
  });

  return ok({ items: visible.slice(0, limit).map(decorate) });
});

export const POST = withStore(async (request: Request) => {
  const body = await readJson<{
    mentorshipId?: string;
    title?: string;
    startsAt?: string;
    durationMin?: number;
    joinUrl?: string;
  }>(request);

  // You can only put a meeting in your own pairing's calendar.
  const scoped = await guardMentorship(body?.mentorshipId, {
    permission: 'workspace.participate',
  });
  if (!scoped.ok) return scoped.response;

  if (!body?.title?.trim() || !body?.startsAt) {
    return badRequest('`title` and `startsAt` are required.');
  }
  if (Number.isNaN(new Date(body.startsAt).getTime())) {
    return badRequest('`startsAt` must be a valid ISO date.');
  }

  const result = await scheduleMeeting({
    mentorshipId: scoped.mentorship.id,
    title: body.title.trim(),
    startsAt: body.startsAt,
    durationMin: body.durationMin,
    joinUrl: body.joinUrl,
  });

  if (!result.ok) {
    if (result.reason === 'not-found') return badRequest('Unknown mentorship.');
    const who = result.role === 'mentor' ? 'The mentor' : 'The mentee';
    return conflict(
      `${who} already has "${result.conflictsWith.title}" scheduled at that time. Choose a different time.`,
    );
  }

  return created(decorate(result.meeting));
});
