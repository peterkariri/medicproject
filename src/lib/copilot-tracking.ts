type CopilotEvent = {
  id: string;
  userId?: string | null;
  type: string;
  path?: string;
  question?: string;
  response?: string;
  suggestion?: string;
  milestone?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
};

const STORAGE_KEY = 'copilot_events_v1';

function genId() {
  return `evt-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
}

function readStore(): CopilotEvent[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CopilotEvent[]) : [];
  } catch {
    return [];
  }
}

function writeStore(events: CopilotEvent[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
}

export function trackEvent(partial: Partial<CopilotEvent>) {
  const event: CopilotEvent = {
    id: genId(),
    type: partial.type ?? 'unknown',
    path: partial.path,
    question: partial.question,
    response: partial.response,
    suggestion: partial.suggestion,
    milestone: partial.milestone ?? null,
    metadata: partial.metadata ?? null,
    userId: partial.userId ?? null,
    createdAt: new Date().toISOString(),
  };

  const events = readStore();
  events.push(event);
  writeStore(events);

  // Fire-and-forget attempt to sync immediately.
  void syncPendingEvents().catch(() => {
    // swallow — we keep events in localStorage until successful
  });

  return event;
}

export async function syncPendingEvents() {
  const events = readStore();
  if (!events.length) return;

  try {
    const res = await fetch('/api/coach/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ events }),
    });

    if (!res.ok) throw new Error('sync failed');

    // clear only on success
    localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    // keep events persisted for later retry
    throw err;
  }
}

export function clearPendingEvents() {
  localStorage.removeItem(STORAGE_KEY);
}

export type { CopilotEvent };
