import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';
import { APPLICATION_FORMS, COHORT, longDate } from '@/lib/site';

type Track = keyof typeof APPLICATION_FORMS;

/**
 * The call for applications: a link to each Google Form. `tracks` limits it
 * to one programme (the Women Mentoring Women page shows only its own);
 * `tone` picks colours for a light section or the dark primary band.
 */
export function ApplyForms({
  tracks = ['general', 'wmw'],
  tone = 'light',
  className,
}: {
  tracks?: Track[];
  tone?: 'light' | 'dark';
  className?: string;
}) {
  const dark = tone === 'dark';
  return (
    <div className={cn('grid gap-4', tracks.length > 1 && 'md:grid-cols-2', className)}>
      {tracks.map((track) => {
        const forms = APPLICATION_FORMS[track];
        return (
          <div
            key={track}
            className={cn(
              'flex flex-col gap-3 rounded-2xl border p-5',
              dark ? 'border-on-primary/25 bg-on-primary/5' : 'border-outline-variant/30 bg-surface-container-lowest',
            )}
          >
            <p className={cn('text-label-lg font-bold', dark ? 'text-on-primary' : 'text-primary')}>{forms.title}</p>
            {([
              ['mentor', 'Apply as a mentor'],
              ['mentee', 'Apply as an SYP (mentee)'],
            ] as const).map(([role, text]) => (
              <a
                key={role}
                href={forms[role].href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${text} — ${forms.title} (Google Form, opens in a new tab)`}
                className={cn(
                  'flex items-center justify-between gap-3 rounded-full px-5 py-3 text-label-md font-semibold transition-colors',
                  dark
                    ? 'bg-on-primary text-primary hover:bg-on-primary/90'
                    : 'bg-primary text-on-primary hover:bg-primary/90',
                )}
              >
                {text}
                <Icon name="open_in_new" size={16} />
              </a>
            ))}
          </div>
        );
      })}
      <p className={cn('text-label-sm md:col-span-2', dark ? 'opacity-80' : 'text-on-surface-variant')}>
        The forms open in Google Forms. The team selects applicants and emails the people selected a link to set up
        their account; the {COHORT.label} mentorship runs from {longDate(COHORT.starts)} to {longDate(COHORT.ends)}.
      </p>
    </div>
  );
}

/** The programme's monthly meetings for the cohort year, launch and closure marked. */
export function MeetingDates({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <p className="text-body-md text-on-surface-variant">
        {COHORT.meetingRule} Meetings start at {COHORT.meetingTime}.
      </p>
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {COHORT.meetings.map((m) => {
          const note = m.note || undefined;
          return (
            <li
              key={m.date}
              className={cn(
                'flex flex-col gap-1 rounded-2xl border p-4',
                note ? 'border-secondary/40 bg-secondary/5' : 'border-outline-variant/30 bg-surface-container-lowest',
              )}
            >
              <time dateTime={m.date} className="text-label-lg font-semibold text-primary">
                {longDate(m.date)}
              </time>
              <span className="text-label-sm text-on-surface-variant">
                {note ?? 'Programme meeting'} · {COHORT.meetingTime}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
