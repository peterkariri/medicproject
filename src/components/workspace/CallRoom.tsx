'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { api, ApiError } from '@/lib/api-client';
import type { CallSession, HealthResult, Person } from '@/lib/types';

/** What the server hands the room: where to connect, and as whom. */
export interface RoomConfig {
  domain: string;
  roomName: string;
  jwt: string | null;
  scriptUrl: string;
  mode: 'jaas' | 'self-hosted' | 'public';
  displayName: string;
  email: string;
}

/** The slice of Jitsi's External API this room uses. */
interface JitsiApi {
  addListener(event: string, fn: (...args: unknown[]) => void): void;
  executeCommand(command: string, ...args: unknown[]): void;
  dispose(): void;
}
type JitsiCtor = new (domain: string, options: Record<string, unknown>) => JitsiApi;

declare global {
  interface Window {
    JitsiMeetExternalAPI?: JitsiCtor;
  }
}

const PING_MS = 60_000;
const MIN_SESSION_MINUTES = 5;

function loadScript(src: string): Promise<JitsiCtor> {
  if (window.JitsiMeetExternalAPI) return Promise.resolve(window.JitsiMeetExternalAPI);
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    const script = existing ?? document.createElement('script');
    script.addEventListener('load', () =>
      window.JitsiMeetExternalAPI
        ? resolve(window.JitsiMeetExternalAPI)
        : reject(new Error('no api')),
    );
    script.addEventListener('error', () => reject(new Error('load failed')));
    if (!existing) {
      script.src = src;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

type Phase = 'idle' | 'connecting' | 'live' | 'left' | 'error';

/**
 * The session room: a Jitsi video call inside the app.
 *
 * Each person's browser reports when they enter and leave the call, and checks
 * in every minute while they are in it. When the last person leaves, the call
 * is booked as a session if the mentor and SYP were in it together for at
 * least five minutes — so the health score reflects meetings that happened,
 * not buttons that were clicked.
 */
export function CallRoom({
  mentorshipId,
  participants,
  agenda,
  room,
  partnerName,
}: {
  mentorshipId: string;
  participants: Person[];
  agenda: { id: string; text: string; done: boolean }[];
  /** Null for someone who may look but not join (an admin). */
  room: RoomConfig | null;
  partnerName: string;
}) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<{ call: CallSession; health: HealthResult | null } | null>(
    null,
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<JitsiApi | null>(null);
  const callIdRef = useRef<string | null>(null);
  const pingRef = useRef<number | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const { push } = useToast();

  const stopPing = () => {
    if (pingRef.current !== null) window.clearInterval(pingRef.current);
    pingRef.current = null;
  };

  // Leaving by closing the tab: a beacon is the one request that still goes out.
  const beaconLeave = useCallback(() => {
    const callId = callIdRef.current;
    if (!callId) return;
    callIdRef.current = null;
    navigator.sendBeacon(
      '/api/calls/leave',
      new Blob([JSON.stringify({ callId, action: 'leave' })], { type: 'application/json' }),
    );
  }, []);

  useEffect(() => {
    window.addEventListener('pagehide', beaconLeave);
    return () => {
      window.removeEventListener('pagehide', beaconLeave);
      // Navigating away inside the app unmounts the room: that is leaving too.
      stopPing();
      beaconLeave();
      apiRef.current?.dispose();
      apiRef.current = null;
    };
  }, [beaconLeave]);

  async function entered() {
    try {
      const call = await api.post<CallSession>('/api/calls', { mentorshipId });
      callIdRef.current = call.id;
      setPhase('live');
      stopPing();
      pingRef.current = window.setInterval(() => {
        const callId = callIdRef.current;
        if (callId) void api.patch('/api/calls', { callId, action: 'ping' }).catch(() => undefined);
      }, PING_MS);
    } catch (err) {
      push(err instanceof ApiError ? err.message : 'Could not record that you joined', 'error');
    }
  }

  async function left() {
    stopPing();
    const callId = callIdRef.current;
    callIdRef.current = null;
    apiRef.current?.dispose();
    apiRef.current = null;
    setPhase('left');
    if (!callId) return;
    try {
      const res = await api.patch<{ call: CallSession; health: HealthResult | null }>(
        '/api/calls',
        { callId, action: 'leave' },
      );
      setResult(res);
      startTransition(() => router.refresh());
    } catch {
      push('Could not record that you left', 'error');
    }
  }

  async function join() {
    if (!room || !containerRef.current) return;
    setPhase('connecting');
    setResult(null);
    try {
      const JitsiMeetExternalAPI = await loadScript(room.scriptUrl);
      const jitsi = new JitsiMeetExternalAPI(room.domain, {
        roomName: room.roomName,
        parentNode: containerRef.current,
        width: '100%',
        height: '100%',
        ...(room.jwt ? { jwt: room.jwt } : {}),
        userInfo: { displayName: room.displayName, email: room.email },
        configOverwrite: {
          prejoinConfig: { enabled: true },
          disableDeepLinking: true,
          // Phones open the call here rather than being sent to the Jitsi app.
          disableInviteFunctions: true,
          enableWelcomePage: false,
          chromeExtensionBanner: null,
        },
        interfaceConfigOverwrite: { MOBILE_APP_PROMO: false, SHOW_JITSI_WATERMARK: false },
      });
      apiRef.current = jitsi;
      jitsi.addListener('videoConferenceJoined', () => void entered());
      jitsi.addListener('videoConferenceLeft', () => void left());
      jitsi.addListener('readyToClose', () => void left());
    } catch {
      setPhase('error');
    }
  }

  const live = phase === 'connecting' || phase === 'live';

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <div className="min-w-0 flex-1">
        <div className="relative overflow-hidden rounded-3xl bg-primary-container">
          {/* Jitsi mounts its iframe here; kept in the DOM so the ref is stable. */}
          <div
            ref={containerRef}
            className={live ? 'h-[70vh] min-h-[26rem] w-full' : 'hidden'}
            aria-label="Video call"
          />

          {!live && (
            <div className="flex min-h-[22rem] flex-col items-center justify-center gap-5 p-8 text-center">
              <div className="flex -space-x-3">
                {participants.map((person) => (
                  <Avatar key={person.id} name={person.name} id={person.id} size="xl" ring />
                ))}
              </div>
              {phase === 'left' ? (
                <LeftSummary result={result} partnerName={partnerName} />
              ) : phase === 'error' ? (
                <p className="max-w-md text-body-md text-on-primary-container">
                  The video service could not be reached. Check your connection and try again.
                </p>
              ) : (
                <p className="max-w-md text-body-md text-on-primary-container">
                  {room
                    ? `Join when you are ready. ${partnerName} joins from their own workspace; the session counts once you have both been in the call for ${MIN_SESSION_MINUTES} minutes.`
                    : 'Only the mentor and SYP of this pairing can join its calls.'}
                </p>
              )}
              {room && (
                <Button onClick={join} size="lg">
                  <Icon name="video_call" size={18} />
                  {phase === 'left' ? 'Rejoin' : 'Join video call'}
                </Button>
              )}
              {room?.mode === 'public' && (
                <p className="max-w-md text-label-sm text-on-primary-container/70">
                  Test mode: the free public Jitsi server. It asks someone to sign in with Google or
                  GitHub before a call starts, so set up JaaS or your own server for the programme.
                </p>
              )}
            </div>
          )}
        </div>

        {phase === 'live' && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <Chip tone="error" icon="videocam">
              Live
            </Chip>
            <Button variant="danger" onClick={() => apiRef.current?.executeCommand('hangup')}>
              <Icon name="call_end" size={18} />
              Leave call
            </Button>
          </div>
        )}
      </div>

      <aside className="w-full lg:w-80">
        <div className="surface-1 rounded-3xl p-6">
          <h3 className="mb-4 flex items-center gap-2 text-body-lg font-semibold text-primary">
            <Icon name="view_agenda" size={20} className="text-outline" />
            Agenda
          </h3>
          {agenda.length === 0 ? (
            <p className="text-label-md text-on-surface-variant">
              No agenda items for this session.
            </p>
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
                  <span
                    className={
                      item.done ? 'text-on-surface-variant line-through' : 'text-on-surface'
                    }
                  >
                    {item.text}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-6 flex items-start gap-2 border-t border-outline-variant/20 pt-4 text-label-sm text-on-surface-variant">
            <Icon name="tips_and_updates" size={16} className="mt-0.5 shrink-0" />
            The session is recorded automatically: who joined, when, and for how long. It counts
            once you have both been in the call for {MIN_SESSION_MINUTES} minutes.
          </p>
        </div>
      </aside>
    </div>
  );
}

function LeftSummary({
  result,
  partnerName,
}: {
  result: { call: CallSession; health: HealthResult | null } | null;
  partnerName: string;
}) {
  if (!result) return <p className="text-body-md text-on-primary-container">You left the call.</p>;
  const { call, health } = result;
  if (!call.endedAt) {
    return (
      <p className="max-w-md text-body-md text-on-primary-container">
        You left the call. {partnerName} is still in it; the session is recorded when they leave
        too.
      </p>
    );
  }
  if (call.held) {
    return (
      <div className="max-w-md text-on-primary-container">
        <p className="text-headline-md">Session recorded</p>
        <p className="mt-2 text-body-md">
          {call.durationMin} minute{call.durationMin === 1 ? '' : 's'} together.
          {health ? ` The pairing’s health is now ${health.score}%.` : ''}
        </p>
      </div>
    );
  }
  return (
    <p className="max-w-md text-body-md text-on-primary-container">
      Not counted as a session: you and {partnerName} were in the call together for{' '}
      {call.durationMin ?? 0} minute{call.durationMin === 1 ? '' : 's'} (it needs{' '}
      {MIN_SESSION_MINUTES}).
    </p>
  );
}
