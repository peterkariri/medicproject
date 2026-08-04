import { badRequest, created, ok } from '@/lib/api';
import { guard } from '@/lib/api-auth';
import { readJson } from '@/lib/api';
import { getMeetings, getMentorship, getPerson, getUpcomingMeetings, scheduleMeeting } from '@/lib/db';
import type { Meeting } from '@/lib/types';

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
export async function GET(request: Request) {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const idsParam = url.searchParams.get('mentorshipIds');
  const limit = Number(url.searchParams.get('limit') ?? '10');

  const rows = idsParam
    ? getUpcomingMeetings(idsParam.split(',').filter(Boolean), limit)
    : getMeetings().slice(0, limit);

  return ok({ items: rows.map(decorate) });
}

export async function POST(request: Request) {
  const auth = await guard('workspace.participate');
  if (!auth.ok) return auth.response;

  const body = await readJson<{
    mentorshipId?: string;
    title?: string;
    startsAt?: string;
    durationMin?: number;
  }>(request);

  if (!body?.mentorshipId || !body?.title?.trim() || !body?.startsAt) {
    return badRequest('`mentorshipId`, `title` and `startsAt` are required.');
  }
  if (Number.isNaN(new Date(body.startsAt).getTime())) {
    return badRequest('`startsAt` must be a valid ISO date.');
  }

  const meeting = await scheduleMeeting({
    mentorshipId: body.mentorshipId,
    title: body.title.trim(),
    startsAt: body.startsAt,
    durationMin: body.durationMin,
  });
  return meeting ? created(decorate(meeting)) : badRequest('Unknown mentorship.');
}
