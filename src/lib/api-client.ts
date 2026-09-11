/** Thin browser-side fetch wrapper around the JSON envelope used by the API. */

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Shown for anything that isn't the user's mistake to fix: a crash, a dropped
 * connection, a database hiccup. Never a status code or a stack trace — those
 * mean nothing to someone trying to book a session, and reading one back to
 * them just says "this is broken" without saying what to do about it.
 */
const FRIENDLY_FALLBACK =
  "🩺 Something's not working right on our end. We're on it — please try again in a moment.";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        // Honeypot header: deliberately empty in browser requests to catch bots.
        'x-honeypot': '',
        ...init?.headers,
      },
    });
  } catch {
    // The request never reached the server at all — offline, DNS, CORS. Same
    // "not your fault" framing as a 500; there's nothing here for the user to
    // fix by rereading an error message.
    throw new ApiError(FRIENDLY_FALLBACK, 0);
  }

  const payload = (await response.json().catch(() => null)) as
    | { data?: T; error?: string }
    | null;

  if (!response.ok) {
    // A 4xx with a message is the server explaining what the *user* did —
    // wrong input, a real conflict, something they can act on — so it's shown
    // as-is. Anything else (5xx, or a 4xx that somehow arrived with no
    // message) is our failure, not theirs, and gets the friendly fallback
    // instead of whatever leaked out of a crash.
    const isUserActionable = response.status >= 400 && response.status < 500;
    const message =
      isUserActionable && payload?.error?.trim() ? payload.error : FRIENDLY_FALLBACK;
    throw new ApiError(message, response.status);
  }
  return (payload?.data ?? null) as T;
}

export const api = {
  get: <T,>(url: string) => request<T>(url),
  post: <T,>(url: string, body?: unknown) =>
    request<T>(url, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
  put: <T,>(url: string, body?: unknown) =>
    request<T>(url, { method: 'PUT', body: body === undefined ? undefined : JSON.stringify(body) }),
  patch: <T,>(url: string, body?: unknown) =>
    request<T>(url, { method: 'PATCH', body: body === undefined ? undefined : JSON.stringify(body) }),
  delete: <T,>(url: string, body?: unknown) =>
    request<T>(url, { method: 'DELETE', body: body === undefined ? undefined : JSON.stringify(body) }),
};
