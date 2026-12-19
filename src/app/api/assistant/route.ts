import Anthropic from '@anthropic-ai/sdk';
import { badRequest, readJson } from '@/lib/api';
import { safetyCheck } from '@/lib/ai-safety';
import { getCorpus } from '@/lib/assistant/corpus';
import { after } from 'next/server';
import { localAnswer, suggestionsFor, topicFor } from '@/lib/assistant/local';
import { recordEvent } from '@/lib/site-events';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { cohortStage } from '@/lib/site';
import { loadSiteSettings } from '@/lib/site-settings';

/**
 * POST /api/assistant — the public site assistant.
 *
 * Answers visitors' questions about the programme, grounded only in the site's
 * own content (see lib/assistant/corpus.ts). Streams NDJSON lines:
 *
 *   {"t":"delta","v":"text"}   append text
 *   {"t":"reset"}              discard what was streamed so far (the answer
 *                              was declined, so the partial isn't one)
 *   {"t":"suggest","v":["…"]}  questions worth asking next, offered as buttons
 *   {"t":"done"}               finished
 *
 * The API key is read here and only here — ANTHROPIC_API_KEY, server-side,
 * never NEXT_PUBLIC_*. Without it, or when a model call fails, answers come
 * from the built-in engine (lib/assistant/local.ts), which matches questions
 * against the same site content. Either way the visitor gets an answer.
 */

export const runtime = 'nodejs';

const MODEL = 'claude-opus-5-5';
const MAX_TURNS = 12;
const MAX_CHARS = 1_000;

const RULES = `You are the website assistant for Global Health Mentorships (GHMe). You answer visitors' questions about the organisation and its mentorship programme.

Answer only from the knowledge below. If the answer isn't there, say plainly that the site doesn't cover it, and point the visitor to the contact email or the most relevant page. Never invent dates, numbers, names, requirements or policies — a confident wrong answer about an application deadline costs someone a year.

Keep answers short: two to four sentences for most questions, in the visitor's language. When a page covers the topic in more depth, name its path, for example /programs.

Write plain text, not Markdown: no asterisks, headings or link syntax. Write a page as its bare path, like /faq, and the email address as it is; both become links. If a list genuinely helps, put each item on its own line starting with "- ".

You are not a medical resource. Visitors work in global health, so diagnosis, drugs, emergencies and mental health are everyday topics of their work and fine to discuss as such — but if someone asks for medical advice about themselves or another person, say you can only help with the mentorship programme and suggest a qualified health professional. If someone describes an emergency or thoughts of harming themselves, before anything else tell them to contact their local emergency number, or a crisis line such as befrienders.org.

Share nothing about members beyond what the public team page says. You cannot sign anyone in, change an account, or see applications — say so and point to /contact when asked.`;

type Turn = { role: 'user' | 'assistant'; content: string };

function validTurns(raw: unknown): Turn[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const out: Turn[] = [];
  for (const t of raw.slice(-MAX_TURNS)) {
    if (!t || typeof t !== 'object') return null;
    const { role, content } = t as Record<string, unknown>;
    if (role !== 'user' && role !== 'assistant') return null;
    if (typeof content !== 'string' || !content.trim()) return null;
    // Earlier turns are context, so a long one is trimmed rather than
    // rejected — rejecting would end the conversation for good.
    out.push({ role, content: content.slice(0, MAX_CHARS * 4) });
  }
  // The model's turn order must start and end with the visitor.
  while (out.length && out[0]!.role !== 'user') out.shift();
  if (!out.length || out[out.length - 1]!.role !== 'user') return null;
  if (out[out.length - 1]!.content.length > MAX_CHARS) return null;
  return out;
}

const line = (o: object) => `${JSON.stringify(o)}\n`;

/**
 * Counts what was asked about, for the console's analytics — after the
 * answer has gone, so it never slows one down. Outside a request (tests)
 * there is no "after", so it simply runs.
 */
function countTopic(topic: string | null) {
  const task = () => recordEvent('assistant', topic ?? 'unanswered');
  try {
    after(task);
  } catch {
    void task();
  }
}

function oneShot(text: string, suggestions: string[] = []) {
  const body =
    line({ t: 'delta', v: text }) + (suggestions.length ? line({ t: 'suggest', v: suggestions }) : '') + line({ t: 'done' });
  return new Response(body, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export async function POST(request: Request) {
  const limited = rateLimit(request, LIMITS.assistant, 'assistant');
  if (limited) return limited;

  const body = await readJson<{ messages?: unknown }>(request);
  const turns = validTurns(body?.messages);
  if (!turns) return badRequest(`Send a conversation ending with your question (up to ${MAX_CHARS} characters).`);

  // Life-safety answers are guaranteed by control flow, before any model call.
  // The clinical and medication patterns are deliberately not applied here:
  // on a global health site, "diagnosis" or "drug policy" is usually someone
  // describing their own work ("do you have mentors in TB diagnosis?"), and a
  // regex can't tell that from a request for advice. The model can, and its
  // instructions above draw that line.
  const blocked = safetyCheck(turns[turns.length - 1]!.content);
  if (blocked && (blocked.category === 'emergency' || blocked.category === 'self-harm')) {
    return oneShot(blocked.text);
  }

  // The admin may have changed the calendar or form links.
  await loadSiteSettings();

  if (!process.env.ANTHROPIC_API_KEY?.trim()) {
    const local = await localAnswer(turns);
    countTopic(local.topic);
    return oneShot(local.text, local.suggestions);
  }

  countTopic(topicFor(turns));
  const client = new Anthropic();
  const corpus = await getCorpus();
  const stage = cohortStage();
  const today = new Date().toISOString().slice(0, 10);

  const stream = client.beta.messages.stream({
    model: MODEL,
    // Answers are a few sentences by design; this is a ceiling, not a target.
    max_tokens: 4096,
    // Chat over a fixed document is the workload low effort suits: fewer
    // tokens per answer, and no loss on questions this bounded.
    output_config: { effort: 'low' },
    // A declined request is re-run server-side on the model Anthropic
    // recommends for that refusal category, instead of reaching the visitor
    // as a dead end.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: [
      // The stable prefix, cached: rules and the whole site. Only the first
      // request after a content change pays for it in full.
      {
        type: 'text',
        text: `${RULES}\n\n<knowledge>\n${corpus}\n</knowledge>`,
        cache_control: { type: 'ephemeral' },
      },
      // Volatile, so it sits after the breakpoint: today's date would
      // otherwise invalidate the cache every midnight.
      {
        type: 'text',
        text: `Today is ${today}. Where the cohort year stands: ${stage.headline}. ${stage.detail}`,
      },
    ],
    messages: turns,
  });

  const encoder = new TextEncoder();
  // Set once the visitor goes away, so nothing writes to a cancelled stream.
  let gone = false;
  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (o: object) => {
        if (!gone) controller.enqueue(encoder.encode(line(o)));
      };
      let streamed = false;
      try {
        // Only text is forwarded. If the model declines mid-answer, the
        // fallback model continues from the text already sent rather than
        // starting over, so its `fallback` marker block needs no handling.
        for await (const event of stream) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            send({ t: 'delta', v: event.delta.text });
            streamed = true;
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === 'refusal') {
          // Every model in the chain declined: what streamed is a fragment.
          send({ t: 'reset' });
          send({
            t: 'delta',
            v: "I can't help with that one. For anything about the programme, /faq and /contact are the best places to go.",
          });
        }
        send({ t: 'suggest', v: suggestionsFor(turns) });
        send({ t: 'done' });
      } catch (error) {
        if (gone || error instanceof Anthropic.APIUserAbortError) return;
        // A rate limit, an outage or a bad key: the visitor still gets an
        // answer, from the built-in engine, instead of an error.
        console.error('[assistant] model call failed, answering locally:', error);
        if (streamed) send({ t: 'reset' });
        const local = await localAnswer(turns);
        send({ t: 'delta', v: local.text });
        send({ t: 'suggest', v: local.suggestions });
        send({ t: 'done' });
      } finally {
        if (!gone) controller.close();
      }
    },
    cancel() {
      // The visitor closed the panel or navigated away mid-answer.
      gone = true;
      stream.abort();
    },
  });

  return new Response(readable, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
