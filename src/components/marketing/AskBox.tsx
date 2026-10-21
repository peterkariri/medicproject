'use client';

import { useState } from 'react';
import { ASK_EVENT } from './SiteAssistant';

const SAMPLES = ['When can I apply?', 'How much time does it take?', 'Is there a fee?'];

/**
 * A question box in the FAQ's opening: type anything, and the site assistant
 * opens with it already asked. The page below answers the common questions;
 * this covers the rest without sending anyone to an inbox first.
 */
export function AskBox() {
  const [q, setQ] = useState('');
  const ask = (question: string) => {
    const text = question.trim();
    if (!text) return;
    window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: text }));
    setQ('');
  };

  return (
    <div className="rounded-[2rem] border border-outline-variant/40 bg-surface-container-lowest p-6 shadow-ambient md:p-8">
      <p className="font-display text-label-lg font-bold text-primary">Ask your own question</p>
      <p className="mt-1 text-label-md text-on-surface-variant">
        Answered from this site&apos;s own pages, straight away.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
        className="mt-5 flex gap-2"
      >
        <label htmlFor="faq-ask" className="sr-only">
          Your question
        </label>
        <input
          id="faq-ask"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={1000}
          placeholder="e.g. Can I apply from any country?"
          className="min-w-0 flex-1 rounded-full border border-outline-variant/60 bg-surface px-4 py-2.5 text-label-md text-on-surface outline-none placeholder:text-outline focus:border-secondary"
        />
        <button
          type="submit"
          disabled={!q.trim()}
          className="shrink-0 rounded-full bg-primary px-5 py-2.5 text-label-md font-semibold text-on-primary transition-opacity disabled:opacity-40"
        >
          Ask
        </button>
      </form>
      <ul className="mt-4 flex flex-wrap gap-2">
        {SAMPLES.map((s) => (
          <li key={s}>
            <button
              type="button"
              onClick={() => ask(s)}
              className="rounded-full border border-secondary/40 px-3 py-1.5 text-label-sm font-semibold text-secondary transition-colors hover:border-secondary hover:bg-secondary/10"
            >
              {s}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
