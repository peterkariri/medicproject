import { badRequest, ok, readJson } from '@/lib/api';
import { LIMITS, rateLimit } from '@/lib/auth/rate-limit';
import { contactEmail, sendMail } from '@/lib/auth/mailer';
import { markEmailed, saveInquiry } from '@/lib/inquiries';
import { validateEmail, sanitizeString } from '@/lib/validation';
import { SITE, contactInbox } from '@/lib/site';

/**
 * POST /api/contact — the public contact form.
 *
 * The message is saved first, for the admin console's inbox, and only then
 * emailed to the team as a notification. It used to be emailed and nothing
 * else, so whenever sending failed the visitor was told to try again and
 * the message was lost. Now it reaches the team if either step works; the
 * visitor sees an error only when both fail, and is given the address to
 * write to instead.
 */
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
  const email = body.email.trim().toLowerCase();
  if (!name || !message) return badRequest('Name and message cannot be empty.');

  const { saved, inquiry } = await saveInquiry({ name, email, message });

  const mail = await sendMail(contactEmail({ to: contactInbox(), name, fromEmail: email, message }));
  if (mail.delivered && saved) await markEmailed(inquiry.id).catch(() => {});

  // A log-only "delivery" (no mail transport, in development) counts as
  // delivered: the message is in the server log.
  const reachedTheTeam = saved || mail.delivered || mail.transport === 'log';
  if (!reachedTheTeam) {
    return badRequest(`Your message couldn't be sent just now. Please email us directly at ${SITE.contactEmail}.`);
  }

  return ok({ sent: true });
};
