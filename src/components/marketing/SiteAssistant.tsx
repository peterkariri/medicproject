'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { BrandMark } from './BrandMark';
import { SITE } from '@/lib/site';

/**
 * `failed` turns are shown but never sent back as conversation history;
 * `suggestions` are the follow-up questions offered under an answer.
 */
type Turn = { role: 'user' | 'assistant'; content: string; failed?: boolean; suggestions?: string[] };

/**
 * Window event that opens the assistant with a question already asked —
 * `window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: 'question' }))`.
 * The FAQ's question box uses it.
 */
export const ASK_EVENT = 'ghme:ask';

const STARTERS = [
  'When can I apply as a mentee?',
  'How much time does mentoring take?',
  'How are mentors and mentees matched?',
];

/** The public pages: the assistant appears on these and links to them. */
const PUBLIC = [
  '/about', '/programs', '/team', '/women-mentoring-women', '/partnerships',
  '/blog', '/faq', '/contact', '/privacy', '/terms',
];
const LINKABLE = new Set([...PUBLIC, '/', '/login']);

const isPublic = (path: string) =>
  path === '/' || PUBLIC.some((p) => path === p || path.startsWith(`${p}/`));

/** Compares links loosely: protocol, "www." and a trailing slash don't count. */
const bare = (url: string) =>
  url.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
const SOCIAL = new Map(SITE.socials.map((s) => [bare(s.href), s.href]));

const TOKEN = /(https?:\/\/[^\s)]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\/[a-z][a-z-]*(?:\/[a-z0-9-]+)?)/g;
const LINK = 'font-semibold text-secondary underline underline-offset-2';

/**
 * Turns the site paths, the contact address and the social profiles in an
 * answer into links. Allowlisted on purpose: model output can never put an
 * arbitrary link in front of a visitor, only ones the site already publishes.
 */
function linkify(text: string, onFollow: () => void): ReactNode[] {
  return text.replace(/\*\*/g, '').split(TOKEN).map((part, i) => {
    if (part === SITE.contactEmail) {
      return <a key={i} href={`mailto:${part}`} className={LINK}>{part}</a>;
    }
    if (part.startsWith('http')) {
      const url = part.replace(/[.,;:!?]+$/, '');
      const href = SOCIAL.get(bare(url));
      if (href) {
        return (
          <Fragment key={i}>
            <a href={href} target="_blank" rel="noopener noreferrer" className={LINK}>{url}</a>
            {part.slice(url.length)}
          </Fragment>
        );
      }
    }
    if (LINKABLE.has(part) || /^\/blog\/[a-z0-9-]+$/.test(part)) {
      return <Link key={i} href={part} onClick={onFollow} className={LINK}>{part}</Link>;
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

/**
 * The public site assistant: answers visitors' questions from the site's own
 * content, streamed as it is written (see app/api/assistant).
 *
 * Mounted once in the root layout rather than in each page's header, so the
 * conversation survives navigation: a visitor can follow /programs from an
 * answer and keep reading with the answer still open beside it. A panel, not
 * a modal — it never blocks the page behind it.
 */
export function SiteAssistant() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [announce, setAnnounce] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  // Focus follows the panel: into the question box on open, back to the
  // launcher on close, so keyboard users never lose their place.
  useEffect(() => {
    if (open) inputRef.current?.focus();
    else if (wasOpen.current) launcherRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [turns]);

  // Questions asked from elsewhere on the page (see ASK_EVENT). Kept in a
  // ref so the listener always calls the current `ask`, with current turns.
  const askRef = useRef<(q: string) => void>(() => {});
  useEffect(() => {
    const onAsk = (e: Event) => {
      const q = (e as CustomEvent<string>).detail;
      if (typeof q !== 'string' || !q.trim()) return;
      setOpen(true);
      askRef.current(q);
    };
    window.addEventListener(ASK_EVENT, onAsk);
    return () => window.removeEventListener(ASK_EVENT, onAsk);
  }, []);

  if (!isPublic(pathname)) return null;

  // On a phone the panel covers the page, so following a link closes it.
  const onFollow = () => {
    if (window.matchMedia('(max-width: 639px)').matches) setOpen(false);
  };

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;

    // A failed answer and the question it failed on are left out, so the
    // history stays a clean question-answer sequence.
    const history: Turn[] = [];
    turns.forEach((t, i) => {
      if (t.failed || turns[i + 1]?.failed) return;
      history.push({ role: t.role, content: t.content });
    });
    history.push({ role: 'user', content: q });

    setTurns((ts) => [...ts, { role: 'user', content: q }, { role: 'assistant', content: '' }]);
    setDraft('');
    if (inputRef.current) inputRef.current.style.height = '';
    setBusy(true);
    setAnnounce('');

    let answer = '';
    let suggestions: string[] = [];
    const write = (content: string, failed = false) => {
      answer = content;
      setTurns((ts) => [...ts.slice(0, -1), { role: 'assistant', content, failed, suggestions }]);
    };

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history }),
      });

      if (!res.headers.get('content-type')?.includes('ndjson') || !res.body) {
        // Rate limits and validation errors arrive as plain JSON.
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        write(
          res.status === 429
            ? "You've asked a lot of questions in a short time. Give it a few minutes and try again."
            : (err?.error ?? 'That question could not be sent. Try again.'),
          true,
        );
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buffer.indexOf('\n')) >= 0) {
          const raw = buffer.slice(0, nl);
          buffer = buffer.slice(nl + 1);
          if (!raw) continue;
          const ev = JSON.parse(raw) as { t: string; v?: string | string[] };
          if (ev.t === 'delta' && typeof ev.v === 'string') write(answer + ev.v);
          else if (ev.t === 'reset') write('');
          else if (ev.t === 'suggest' && Array.isArray(ev.v)) {
            suggestions = ev.v.filter((q): q is string => typeof q === 'string').slice(0, 3);
            write(answer);
          } else if (ev.t === 'error') write(typeof ev.v === 'string' ? ev.v : 'Something went wrong. Try again.', true);
        }
      }
      // A 503 means the assistant is switched off: its signpost is an answer
      // to show, not a conversation turn to build on.
      if (res.status !== 200) write(answer, true);
      if (!answer) write('No answer came back. Try asking again.', true);
    } catch {
      write('The connection dropped before the answer finished. Try again.', true);
    } finally {
      setBusy(false);
      setAnnounce(answer);
      inputRef.current?.focus();
    }
  }

  askRef.current = ask;

  return (
    <>
      {!open && (
        <button
          ref={launcherRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Ask about the programme"
          className="fixed bottom-4 right-4 z-[60] flex items-center gap-2.5 rounded-full bg-[rgb(var(--brand-night))] py-1.5 pl-1.5 pr-4 text-label-md font-semibold text-white shadow-lg ring-2 ring-[rgb(var(--brand-blue))]/70 transition-transform duration-300 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[rgb(var(--brand-blue))] motion-reduce:transition-none sm:bottom-6 sm:right-6 sm:pr-5"
        >
          <BrandMark className="h-9 w-9" />
          <span className="sm:hidden">Ask</span>
          <span className="hidden sm:inline">Ask about the programme</span>
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-labelledby="site-assistant-title"
          className="fixed inset-x-3 bottom-3 z-[60] flex max-h-[min(640px,calc(100dvh-1.5rem))] origin-bottom-right animate-[assistant-in_320ms_cubic-bezier(0.22,1,0.36,1)] flex-col overflow-hidden rounded-3xl bg-surface-container-lowest shadow-2xl ring-1 ring-outline-variant/40 motion-reduce:animate-none sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[400px]"
        >
          <header className="flex items-center gap-3 bg-[rgb(var(--brand-night))] px-4 py-3 text-white">
            <BrandMark className="h-9 w-9" />
            <div className="min-w-0 flex-1">
              <h2 id="site-assistant-title" className="font-display text-label-lg font-bold text-white">
                Ask about the programme
              </h2>
              <p className="text-label-sm text-white/70">Answers come from this website&apos;s own pages.</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close the assistant"
              className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {turns.length === 0 ? (
              <div>
                <p className="text-body-sm text-on-surface-variant">
                  Ask about applying, the cohort calendar, matching or the team.
                </p>
                <ul className="mt-3 flex flex-col gap-2">
                  {STARTERS.map((s) => (
                    <li key={s}>
                      <button
                        type="button"
                        onClick={() => ask(s)}
                        className="w-full rounded-2xl border border-outline-variant/50 px-3.5 py-2.5 text-left text-label-md text-on-surface transition-colors hover:border-secondary hover:bg-surface-container-low"
                      >
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <>
                {turns.map((t, i) => (
                  <div key={i} className={t.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                    {t.role === 'user' ? (
                      <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-label-md text-on-primary">
                        {t.content}
                      </p>
                    ) : (
                      <p
                        className={
                          t.failed
                            ? 'max-w-[90%] whitespace-pre-wrap rounded-2xl rounded-bl-md border border-outline-variant/60 px-3.5 py-2.5 text-label-md leading-relaxed text-on-surface-variant'
                            : 'max-w-[90%] whitespace-pre-wrap rounded-2xl rounded-bl-md bg-surface-container px-3.5 py-2.5 text-label-md leading-relaxed text-on-surface'
                        }
                      >
                        {t.content ? (
                          linkify(t.content, onFollow)
                        ) : (
                          <span className="inline-flex gap-1 py-1.5">
                            <span className="sr-only">Writing an answer</span>
                            {[0, 1, 2].map((d) => (
                              <span
                                key={d}
                                aria-hidden
                                className="h-1.5 w-1.5 animate-pulse rounded-full bg-on-surface-variant/60 motion-reduce:animate-none"
                                style={{ animationDelay: `${d * 160}ms` }}
                              />
                            ))}
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                ))}
                {/* Where to go next, under the latest answer only — so the
                    conversation always has an obvious next step. */}
                {!busy && (turns.at(-1)?.suggestions?.length ?? 0) > 0 && (
                  <ul aria-label="Suggested questions" className="flex flex-wrap gap-2 pt-1">
                    {turns.at(-1)!.suggestions!.map((q) => (
                      <li key={q}>
                        <button
                          type="button"
                          onClick={() => ask(q)}
                          className="rounded-full border border-secondary/40 px-3 py-1.5 text-left text-label-sm font-semibold text-secondary transition-colors hover:border-secondary hover:bg-secondary/10"
                        >
                          {q}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>

          {/* One announcement per finished answer — announcing the streamed
              text as it arrives would read it out a word at a time. */}
          <p className="sr-only" aria-live="polite">
            {announce}
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(draft);
            }}
            className="flex items-end gap-2 border-t border-outline-variant/40 p-3"
          >
            <label htmlFor="site-assistant-input" className="sr-only">
              Your question
            </label>
            <textarea
              id="site-assistant-input"
              ref={inputRef}
              value={draft}
              maxLength={1000}
              onChange={(e) => {
                setDraft(e.target.value);
                // Grow with the question, up to the max-height below.
                e.target.style.height = '';
                e.target.style.height = `${e.target.scrollHeight}px`;
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  ask(draft);
                }
              }}
              rows={1}
              placeholder="Ask a question"
              className="max-h-32 min-h-[44px] flex-1 resize-none rounded-2xl border border-outline-variant/50 bg-surface px-3.5 py-2.5 text-label-md text-on-surface outline-none placeholder:text-outline focus:border-secondary"
            />
            <button
              type="submit"
              disabled={busy || !draft.trim()}
              aria-label="Send question"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary transition-opacity disabled:opacity-40"
            >
              <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
          </form>
        </section>
      )}
    </>
  );
}
