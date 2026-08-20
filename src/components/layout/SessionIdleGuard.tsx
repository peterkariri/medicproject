'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { IDLE_TIMEOUT_MS } from '@/lib/auth/constants';
import { useToast } from '@/components/ui/Toast';

/** Warn the user a couple of minutes before the server actually signs them out. */
const WARNING_BEFORE_MS = 2 * 60_000;

const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'] as const;

/**
 * Signs an unattended session out client-side.
 *
 * The server is what actually enforces the 20-minute idle timeout — every
 * authenticated request slides (or, past the deadline, rejects) the session
 * in `getSessionRecord`. That alone only takes effect on the *next* request,
 * though: a tab left open on a static page with nobody touching it would sit
 * there rendering stale data indefinitely, and only discover it's signed out
 * when someone eventually clicks something. This watches for real activity
 * (mouse, keyboard, touch, scroll) and proactively redirects to sign-in once
 * that same window has elapsed, so an unattended screen doesn't stay up.
 */
export function SessionIdleGuard() {
  const router = useRouter();
  const { push } = useToast();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warningRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastResetRef = useRef(0);

  useEffect(() => {
    function signOut() {
      // Best-effort: revoke the server-side session, but redirect regardless
      // — the point is to secure the screen even if this call fails.
      fetch('/api/auth/logout', { method: 'POST' }).finally(() => {
        router.push('/login?timeout=1');
      });
    }

    function warn() {
      push("You've been idle a while — you'll be signed out soon unless you keep working.", 'info');
    }

    function reset() {
      const now = Date.now();
      // A mousemove stream fires far more often than the timer needs; only
      // rebuild it when meaningfully idle time has actually passed.
      if (now - lastResetRef.current < 5_000) return;
      lastResetRef.current = now;

      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (warningRef.current) clearTimeout(warningRef.current);
      timeoutRef.current = setTimeout(signOut, IDLE_TIMEOUT_MS);
      warningRef.current = setTimeout(warn, Math.max(0, IDLE_TIMEOUT_MS - WARNING_BEFORE_MS));
    }

    reset();
    ACTIVITY_EVENTS.forEach((event) => window.addEventListener(event, reset, { passive: true }));

    return () => {
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, reset));
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (warningRef.current) clearTimeout(warningRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
