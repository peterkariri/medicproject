import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';
import { eventFromMeeting, googleCalendarUrl, joinProvider } from '@/lib/meeting-links';
import type { Meeting } from '@/lib/types';

/**
 * Calendar and join controls for a scheduled session.
 *
 * All three work with no Google account connected and no OAuth consent screen:
 *
 *   Add to Google Calendar — Google's public event-template link. The user sees
 *                            a pre-filled event and presses save, and their own
 *                            reminder defaults apply from there.
 *   Download invite        — an RFC 5545 .ics with a 30-minute alarm, which
 *                            covers Apple Calendar, Outlook and the rest.
 *   Join                   — only rendered when the session carries a link that
 *                            passed host validation, so this button can never
 *                            point at an arbitrary URL.
 */
export function SessionActions({
  meeting,
  track,
  className,
}: {
  meeting: Meeting;
  track?: string;
  className?: string;
}) {
  const event = eventFromMeeting(meeting, { description: track });
  const provider = joinProvider(meeting.joinUrl);

  const action =
    'inline-flex items-center gap-1.5 rounded-lg border border-outline-variant/40 px-3 py-1.5 text-label-sm font-medium text-on-surface-variant transition-all duration-200 hover:-translate-y-px hover:border-primary/40 hover:text-primary hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {provider && meeting.joinUrl && (
        <a
          href={meeting.joinUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-label-sm font-medium text-on-primary shadow-sm transition-all duration-200 hover:-translate-y-px hover:bg-primary/90 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Icon name="videocam" size={16} />
          Join {provider}
          <Icon name="open_in_new" size={14} />
        </a>
      )}

      <a
        href={googleCalendarUrl(event)}
        target="_blank"
        rel="noopener noreferrer"
        className={action}
      >
        <Icon name="calendar_month" size={16} />
        Add to Google Calendar
      </a>

      <a href={`/api/meetings/${meeting.id}/calendar`} className={action}>
        <Icon name="download" size={16} />
        Download invite
      </a>
    </div>
  );
}
