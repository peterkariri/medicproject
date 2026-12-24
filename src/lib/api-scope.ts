import { NextResponse } from 'next/server';
import { isPreviewing } from './auth/session';
import { runWithStore } from './data/store';

/**
 * Runs a route handler inside its own copy of the working set.
 *
 * Without this every concurrent request shares one module-level store, so
 * `hydrate()` on request A swaps collections out from under request B
 * mid-handler. That was survivable while every request loaded the whole
 * database — everyone's snapshot was identical — but scoped hydration means a
 * request now refreshes only the tables it declared, and the rest are whatever
 * some other request happened to leave behind.
 *
 * Wrapping the handler puts the store in an AsyncLocalStorage scope for the
 * lifetime of the request, which also lets `hydrate()` skip collections this
 * request has already fetched.
 *
 * Usage — note the handler is still a plain exported function, which is what
 * Next's route analysis expects:
 *
 *   export const GET = withStore(async (request) => { … })
 */
export function withStore<A extends unknown[]>(
  handler: (...args: A) => Promise<Response>,
): (...args: A) => Promise<Response> {
  return (...args: A) =>
    runWithStore(async () => (await refusedInPreview(args[0])) ?? handler(...args));
}

/** Reads, plus the two things an admin must still do while previewing: leave the preview, and sign out. */
const READS = new Set(['GET', 'HEAD', 'OPTIONS']);
const ALLOWED_IN_PREVIEW = ['/api/session', '/api/auth/'];

/**
 * An admin previewing someone's console sees exactly what they see, but may
 * not act as them: every write is refused, here, for every route at once.
 */
async function refusedInPreview(request: unknown): Promise<Response | null> {
  if (!(request instanceof Request) || READS.has(request.method)) return null;
  const path = new URL(request.url).pathname;
  if (ALLOWED_IN_PREVIEW.some((p) => path.startsWith(p))) return null;
  if (!(await isPreviewing())) return null;
  return NextResponse.json(
    { error: "You're previewing someone else's view, so nothing can be saved. Return to your own console to make changes." },
    { status: 403 },
  );
}
