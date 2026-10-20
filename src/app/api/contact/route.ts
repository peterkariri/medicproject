import { badRequest, ok, readJson } from '@/lib/api';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { contactEmail, sendMail } from '@/lib/auth/mailer';
import { validateEmail, sanitizeString } from '@/lib/validation';
import { contactInbox } from '@/lib/site';



/** POST /api/contact — the public contact form, relayed to the team inbox. */
export const POST = async (request: Request) => {
  const limited = rateLimit(request, LIMITS.contact, 'contact');
  if (limited) return limited;

  const body = await readJson<{ name?: string; email?: string; message?: string }>(request);
  if (!body?.name || !body?.email || !body?.message) {
    return badRequest('Name, email and message are required.');
  }
  // Honeypot: a hidden field that should always arrive empty.
  if ((request.headers.get('x-honeypot') || '') !== '') {
    return badRequest('Bot detected');
  }
  if (!validateEmail(body.email)) return badRequest('Enter a valid email address.');

  const name = sanitizeString(body.name, 200);
  const message = sanitizeString(body.message, 4000);
  if (!name || !message) return badRequest('Name and message cannot be empty.');

  const result = await sendMail(
    contactEmail({ to: contactInbox(), name, fromEmail: body.email.trim().toLowerCase(), message }),
  );

  // A log-only "delivery" (no SMTP configured) is still a success from the
  // visitor's point of view — the message is durably recorded server-side,
  // same as everywhere else in the app that degrades to a log in dev.
  if (!result.delivered && result.transport !== 'log') {
    return badRequest('Could not send your message right now. Please try again shortly.');
  }

  return ok({ sent: true });
};
