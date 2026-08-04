'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import type { CallSession, HealthResult, Person } from '@/lib/types';

/**
 * In-app session room.
 *
 * There is no media server behind this — the value is the bookkeeping: opening
 * the room records a session, and ending it books the session against the plan,
 * completes the scheduled meeting and moves the pairing's health score.
 */
export function CallRoom({
  mentorshipId,
  participants,
  agenda,
}: {
  mentorshipId: string;
  participants: Person[];
  agenda: { id: string; text: string; done: boolean }[];
}) {
  const [call, setCall] = useState<CallSession | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [ended, setEnded] = useState<{ minutes: number; health: HealthResult } | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const { push } = useToast();

  useEffect(() => {
    if (!call || ended) return;
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [call, ended]);

  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  async function join() {
    setBusy(true);
    try {
      const started = await api.post<CallSession>('/api/calls', { mentorshipId });
      setCall(started);
      setSeconds(0);
      push('Session started');
    } catch {
      push('Could not start that session', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
    if (!call) return;
    setBusy(true);
    try {
      const result = await api.patch<{ call: CallSession; health: HealthResult }>('/api/calls', {
        callId: call.id,
      });
      setEnded({ minutes: result.call.durationMin ?? 1, health: result.health });
      setCall(null);
      push(`Session logged — health now ${result.health.score}%`);
      startTransition(() => router.refresh());
    } catch {
      push('Could not close that session', 'error');
    } finally {
      setBusy(false);
    }
  }

  if (ended) {
    return (
      <div className="surface-1 flex flex-col items-center gap-4 rounded-3xl p-10 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary-container/40 text-secondary">
          <Icon name="check_circle" size={32} filled />
        </span>
        <h2 className="text-headline-md text-primary">Session logged</h2>
        <p className="max-w-md text-body-md text-on-surface-variant">
          {ended.minutes} minute{ended.minutes === 1 ? '' : 's'} recorded against the plan. The
          pairing&rsquo;s health is now{' '}
          <span className="font-semibold text-primary">{ended.health.score}%</span> —{' '}
          {ended.health.label.toLowerCase()}.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={() => router.push(`/workspace/${mentorshipId}`)}>
            Back to workspace
          </Button>
          <Button variant="outline" onClick={() => setEnded(null)}>
            Start another session
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <div className="flex-1">
        <div className="relative overflow-hidden rounded-3xl bg-primary-container p-6">
          <div className="absolute right-4 top-4 flex items-center gap-2">
            {call ? (
              <Chip tone="error" icon="videocam">
                Live · {clock}
              </Chip>
            ) : (
              <Chip tone="neutral">Not connected</Chip>
            )}
          </div>

          <div className="grid min-h-[22rem] grid-cols-1 gap-4 sm:grid-cols-2">
            {participants.map((person, index) => (
              <div
                key={person.id}
                className={cn(
                  'flex flex-col items-center justify-center gap-3 rounded-2xl border border-on-primary-container/20 bg-primary/30 p-6',
                  index === 0 && cameraOff && 'opacity-60',
                )}
              >
                <Avatar name={person.name} id={person.id} size="xl" ring />
                <div className="text-center">
                  <p className="text-label-md font-semibold text-on-primary-container">
                    {person.name}
                  </p>
                  <p className="text-label-sm text-on-primary-container/70">{person.title}</p>
                </div>
                {index === 0 && muted && (
                  <Chip tone="error" icon="mic">
                    Muted
                  </Chip>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <Button
            variant={muted ? 'danger' : 'outline'}
            onClick={() => setMuted((v) => !v)}
            disabled={!call}
          >
            <Icon name="mic" size={18} />
            {muted ? 'Unmute' : 'Mute'}
          </Button>
          <Button
            variant={cameraOff ? 'danger' : 'outline'}
            onClick={() => setCameraOff((v) => !v)}
            disabled={!call}
          >
            <Icon name="videocam" size={18} />
            {cameraOff ? 'Start video' : 'Stop video'}
          </Button>
          {call ? (
            <Button variant="danger" onClick={leave} loading={busy}>
              <Icon name="call_end" size={18} />
              End &amp; log session
            </Button>
          ) : (
            <Button onClick={join} loading={busy} size="lg">
              <Icon name="video_call" size={18} />
              Join session
            </Button>
          )}
        </div>
      </div>

      <aside className="w-full lg:w-80">
        <div className="surface-1 rounded-3xl p-6">
          <h3 className="mb-4 flex items-center gap-2 text-body-lg font-semibold text-primary">
            <Icon name="view_agenda" size={20} className="text-outline" />
            Agenda
          </h3>
          {agenda.length === 0 ? (
            <p className="text-label-md text-on-surface-variant">No agenda items for this session.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {agenda.map((item) => (
                <li key={item.id} className="flex items-start gap-2 text-label-md">
                  <Icon
                    name={item.done ? 'check_circle' : 'schedule'}
                    size={18}
                    className={item.done ? 'text-secondary' : 'text-outline'}
                    filled={item.done}
                  />
                  <span className={item.done ? 'text-on-surface-variant line-through' : 'text-on-surface'}>
                    {item.text}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-6 flex items-start gap-2 border-t border-outline-variant/20 pt-4 text-label-sm text-on-surface-variant">
            <Icon name="tips_and_updates" size={16} className="mt-0.5 shrink-0" />
            Ending the session books it against the plan and completes the scheduled meeting.
          </p>
        </div>
      </aside>
    </div>
  );
}
