'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { Icon } from '@/components/ui/Icon';
import { api } from '@/lib/api-client';
import { trackEvent } from '@/lib/copilot-tracking';
import { cn } from '@/lib/cn';
import type { ChatMessage } from '@/lib/types';

/**
 * Persistent AI Coach.
 *
 * A floating action button surfaces a contextual nudge on hover; opening it
 * reveals the conversation drawer. Replies come from `/api/coach`, which is
 * grounded in live platform state, so guidance always matches what the user
 * can see on screen.
 */

interface CoachReply {
  text: string;
  suggestions: string[];
}

let messageId = 0;
const nextId = () => `m-${(messageId += 1)}`;

export function AICoach({
  nudge: initialNudge,
  defaultOpen = false,
}: {
  nudge: string;
  /** Set by the sidebar CTA, which remounts this component to force it open. */
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [nudge, setNudge] = useState(initialNudge);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadedBriefing, setLoadedBriefing] = useState(false);
  const pathname = usePathname();
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Keep the floating nudge in step with server state after mutations.
  useEffect(() => setNudge(initialNudge), [initialNudge]);

  useEffect(() => {
    if (!open || loadedBriefing) return;
    setLoadedBriefing(true);
    setBusy(true);
    api
      .get<{ briefing: CoachReply; nudge: string }>('/api/coach')
      .then((result) => {
        setNudge(result.nudge);
        setMessages([
          {
            id: nextId(),
            author: 'coach',
            text: result.briefing.text,
            createdAt: new Date().toISOString(),
            suggestions: result.briefing.suggestions,
          },
        ]);
        // track that the user saw the briefing
        try {
          trackEvent({ type: 'briefing_shown', path: pathname });
        } catch {}
      })
      .catch(() => {
        setMessages([
          {
            id: nextId(),
            author: 'coach',
            text: 'I could not reach the intelligence service just now. Try again in a moment.',
            createdAt: new Date().toISOString(),
          },
        ]);
      })
      .finally(() => setBusy(false));
  }, [open, loadedBriefing, pathname]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  const ask = useCallback(async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || busy) return;

    setMessages((current) => [
      ...current,
      { id: nextId(), author: 'user', text: trimmed, createdAt: new Date().toISOString() },
    ]);
    setDraft('');
    setBusy(true);

    try {
      // track the user's question locally before sending
      try {
        trackEvent({ type: 'question', path: pathname, question: trimmed });
      } catch {}
      const reply = await api.post<CoachReply>('/api/coach', { question: trimmed, path: pathname });
      // track the reply too
      try {
        trackEvent({ type: 'answer', path: pathname, question: trimmed, response: reply.text });
      } catch {}
      setMessages((current) => [
        ...current,
        {
          id: nextId(),
          author: 'coach',
          text: reply.text,
          createdAt: new Date().toISOString(),
          suggestions: reply.suggestions,
        },
      ]);
    } catch {
      setMessages((current) => [
        ...current,
        {
          id: nextId(),
          author: 'coach',
          text: 'Something went wrong reaching the coach. Please try again.',
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }, [busy, pathname]);

  const lastSuggestions =
    [...messages].reverse().find((m) => m.author === 'coach')?.suggestions ?? [];

  const handleClose = useCallback(() => setOpen(false), []);

  return (
    <>
      {/* Floating trigger */}
      <div className="group fixed bottom-24 right-5 z-[60] flex flex-col items-end gap-3 md:bottom-8 md:right-8">
        <div
          className="glass-panel pointer-events-none max-w-[250px] translate-y-3 rounded-2xl rounded-br-sm p-4 opacity-0 shadow-ambient transition-all duration-300 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100"
          aria-hidden
        >
          <p className="text-label-sm text-on-surface-variant">{nudge}</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open AI Coach"
          className="relative flex h-14 w-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-ambient transition-transform hover:scale-105 active:scale-95"
        >
          <Icon name="psychology" size={26} filled />
          <span
            className="absolute right-0 top-0 h-3 w-3 rounded-full border-2 border-primary bg-secondary"
            aria-hidden
          />
        </button>
      </div>

      <Drawer
        open={open}
        onClose={handleClose}
        title="Platform Copilot"
        description="Your intelligent guide to navigating the platform"
        footer={
          <div className="flex flex-col gap-2">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void ask(draft);
              }}
              className="flex items-center gap-2"
            >
              <label htmlFor="coach-input" className="sr-only">
                Ask the Copilot a question about navigating the platform
              </label>
              <textarea
                id="coach-input"
                ref={inputRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Ask how to navigate, schedule, set goals..."
                className="input-minimal flex-1 min-h-[48px] resize-none"
                autoComplete="off"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void ask(draft);
                  }
                }}
              />
              <Button type="submit" disabled={!draft.trim() || busy} aria-label="Send message">
                <Icon name="send" size={18} />
              </Button>
            </form>
            {/* The boundary is enforced in `ai-safety.ts`; stating it here means
                users are told the scope before they ask, not only after a
                refusal. */}
            <p className="flex items-start gap-1.5 text-label-sm text-on-surface-variant">
              <Icon name="info" size={14} className="mt-0.5 shrink-0" />
              Platform navigation and onboarding support. I cannot provide medical advice or mentorship.
            </p>
          </div>
        }
      >
        <div ref={listRef} className="flex flex-col gap-4">
          {messages.map((message) =>
            message.author === 'coach' ? (
              <div
                key={message.id}
                className="rounded-2xl rounded-tl-sm border-l-2 border-info bg-surface-container-low p-4"
              >
                <p className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                  <Icon name="explore" size={12} /> Copilot
                </p>
                <p className="text-body-md text-on-surface">{message.text}</p>
              </div>
            ) : (
              <div
                key={message.id}
                className="self-end rounded-2xl rounded-br-sm bg-primary px-4 py-3 text-body-md text-on-primary"
              >
                {message.text}
              </div>
            ),
          )}

          {busy && (
            <div className="flex items-center gap-2 text-label-sm text-on-surface-variant">
              <span className="h-2 w-2 animate-pulse rounded-full bg-info" />
              Analysing your data…
            </div>
          )}

          {!busy && lastSuggestions.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {lastSuggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => {
                    // Populate the draft so the user can edit the suggestion before sending
                    setDraft(suggestion);
                    try { trackEvent({ type: 'suggestion_click', path: pathname, suggestion }); } catch {}
                    setTimeout(() => inputRef.current?.focus(), 0);
                  }}
                  className={cn(
                    'rounded-full border border-outline-variant/60 px-3 py-1.5 text-label-sm',
                    'text-on-surface-variant transition-colors hover:border-primary hover:text-primary',
                  )}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}
        </div>
      </Drawer>
    </>
  );
}
