/**
 * Error visibility with no vendor to sign up for.
 *
 * A production error today is only visible if someone happens to be reading
 * Netlify's function logs. This gives every server-side error one more,
 * optional destination: a webhook URL — a Slack "Incoming Webhook" takes
 * about two minutes to create and needs no paid account, but any endpoint
 * that accepts a JSON POST works. With no URL configured this still logs to
 * the console exactly as before; nothing about today's behavior changes
 * until ERROR_WEBHOOK_URL is set. This is deliberately not a full APM SDK
 * (Sentry and friends) — that's a real upgrade worth making later, but it
 * means picking a vendor and wiring build-time instrumentation, which is a
 * decision for whoever runs this platform, not something to add silently.
 */

export interface ErrorContext {
  path?: string;
  method?: string;
  routeType?: string;
  [key: string]: unknown;
}

let lastSentAt = 0;
const MIN_INTERVAL_MS = 2_000;

/**
 * Fire-and-forget: a broken or slow webhook must never make the original
 * error path slower or throw a second error of its own. Lightly
 * self-throttled so a crash loop doesn't turn into a webhook flood.
 */
export function reportError(err: unknown, context: ErrorContext = {}): void {
  const message = err instanceof Error ? err.message : String(err);
  const stack = err instanceof Error ? err.stack : undefined;

  console.error(`[error] ${context.path ?? 'unknown path'}:`, message, context);

  const webhookUrl = process.env.ERROR_WEBHOOK_URL;
  if (!webhookUrl) return;

  const now = Date.now();
  if (now - lastSentAt < MIN_INTERVAL_MS) return;
  lastSentAt = now;

  const body = JSON.stringify({
    text:
      `:rotating_light: GHMP error on ${context.path ?? 'unknown path'}\n` +
      `*${message}*\n` +
      (context.method ? `method: ${context.method}\n` : '') +
      (context.routeType ? `type: ${context.routeType}\n` : '') +
      (stack ? `\`\`\`${stack.slice(0, 1500)}\`\`\`` : ''),
  });

  fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  }).catch(() => {
    // The webhook itself failing is not something the caller can act on —
    // the console.error above already happened, which is the floor.
  });
}

/** Test-only: the throttle window is module-level state that otherwise leaks between tests. */
export function __resetErrorReportThrottle() {
  lastSentAt = 0;
}
