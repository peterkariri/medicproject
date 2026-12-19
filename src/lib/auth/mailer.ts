import nodemailer, { type Transporter } from 'nodemailer';
import { SITE } from '../site';
import { escapeHtml } from '../validation';

/**
 * Transactional email.
 *
 * Configured through the environment so no credential is ever committed:
 *
 *   GMAIL_USER=you@gmail.com
 *   GMAIL_APP_PASSWORD=xxxxxxxxxxxxxxxx   # Google account → Security → App passwords
 *
 * Generic SMTP works too (SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASSWORD),
 * and so does Resend's HTTP API (RESEND_API_KEY, with MAIL_FROM an address on a
 * domain verified in Resend). Resend over SMTP is just the SMTP settings.
 * With nothing configured the app stays fully usable: codes are written to the
 * server log and surfaced in the API response *in development only*, so the
 * sign-in flow can be exercised without a mailbox.
 */

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface DeliveryResult {
  delivered: boolean;
  transport: 'resend' | 'gmail' | 'smtp' | 'log';
  messageId?: string;
  error?: string;
}

let cached: Transporter | null = null;
let cachedKind: 'gmail' | 'smtp' | null = null;

function transporter(): { transport: Transporter; kind: 'gmail' | 'smtp' } | null {
  if (cached && cachedKind) return { transport: cached, kind: cachedKind };

  const gmailUser = process.env.GMAIL_USER;
  const gmailPass = process.env.GMAIL_APP_PASSWORD;
  if (gmailUser && gmailPass) {
    cached = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: gmailUser, pass: gmailPass.replace(/\s+/g, '') },
    });
    cachedKind = 'gmail';
    return { transport: cached, kind: 'gmail' };
  }

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD } = process.env;
  if (SMTP_HOST && SMTP_USER && SMTP_PASSWORD) {
    const port = Number(SMTP_PORT ?? 587);
    cached = nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
    });
    cachedKind = 'smtp';
    return { transport: cached, kind: 'smtp' };
  }

  return null;
}

const resendKey = () => process.env.RESEND_API_KEY?.trim() || null;

export const mailerConfigured = () => resendKey() !== null || transporter() !== null;

/** Which way mail leaves, for the admin to see before sending a batch. */
export const mailTransport = (): DeliveryResult['transport'] =>
  resendKey() ? 'resend' : (transporter()?.kind ?? 'log');

const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Resolves the From header.
 *
 * `SMTP_USER` is only a usable fallback when the provider's username *is* the
 * mailbox, which is true for Gmail and most classic SMTP hosts. It is not true
 * for the API-key-style providers: on Resend the username is the literal string
 * `resend`, on Postmark it is a server token, on SES it is an IAM key id. Using
 * those verbatim produces `GHMP Career Intelligence <resend>`, which every
 * server rejects with an opaque "invalid sender" error that looks nothing like
 * a configuration mistake.
 *
 * So the fallback is only taken when it actually parses as an address, and
 * otherwise we say plainly what is missing.
 */
function fromAddress(): string {
  const explicit = process.env.MAIL_FROM?.trim();
  if (explicit) return `${SITE.name} <${explicit}>`;

  const inferred = (process.env.GMAIL_USER ?? process.env.SMTP_USER)?.trim();
  if (inferred && LOOKS_LIKE_EMAIL.test(inferred)) {
    return `${SITE.name} <${inferred}>`;
  }

  if (inferred) {
    console.warn(
      `[mailer] SMTP_USER ("${inferred}") is not an email address, so it cannot be the sender. ` +
        'Set MAIL_FROM to an address on a domain you have verified with your provider.',
    );
  }
  return SITE.name;
}

async function sendWithResend(key: string, message: MailMessage): Promise<DeliveryResult> {
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: fromAddress(),
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
        ...(process.env.MAIL_REPLY_TO?.trim() ? { reply_to: process.env.MAIL_REPLY_TO.trim() } : {}),
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string; name?: string };
    if (!res.ok) {
      const reason = body.message ?? `Resend answered ${res.status}`;
      console.error(`[mailer] Resend delivery to ${message.to} failed: ${reason}`);
      return { delivered: false, transport: 'resend', error: reason };
    }
    return { delivered: true, transport: 'resend', messageId: body.id };
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Could not reach Resend';
    console.error(`[mailer] Resend delivery to ${message.to} failed: ${reason}`);
    return { delivered: false, transport: 'resend', error: reason };
  }
}

export async function sendMail(message: MailMessage): Promise<DeliveryResult> {
  const key = resendKey();
  if (key) return sendWithResend(key, message);

  const configured = transporter();

  if (!configured) {
    console.info(
      `[mailer] SMTP not configured — message for ${message.to} logged instead:\n${message.text}`,
    );
    return { delivered: false, transport: 'log' };
  }

  try {
    const info = await configured.transport.sendMail({
      from: fromAddress(),
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      ...(process.env.MAIL_REPLY_TO?.trim() ? { replyTo: process.env.MAIL_REPLY_TO.trim() } : {}),
    });
    return { delivered: true, transport: configured.kind, messageId: info.messageId };
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown mail transport error';
    console.error(`[mailer] delivery to ${message.to} failed: ${reason}`);
    return { delivered: false, transport: configured.kind, error: reason };
  }
}

/* -------------------------------------------------------------------------- */
/* Templates                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Every caller's `heading` is meant to be plain text — several embed a
 * user-supplied name (a signup name, a contact-form name) with no HTML
 * escaping upstream. Escaping once here, rather than trusting each call
 * site to remember, is what actually closes the injection: a name of
 * `<img src=x onerror=...>` would otherwise render live in the recipient's
 * mail client.
 */
export const shell = (
  heading: string,
  body: string,
  footer = 'If you did not request this email you can safely ignore it — no changes were made to your account.',
) => `
<!doctype html>
<html>
  <body style="margin:0;background:#f6f3f5;padding:32px 16px;font-family:Inter,-apple-system,Segoe UI,sans-serif;color:#1b1b1d">
    <table role="presentation" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:24px;border:1px solid #e2e8f0;overflow:hidden">
      <tr>
        <td style="background:#0f172a;padding:24px 32px;color:#ffffff">
          <p style="margin:0;font-size:18px;font-weight:700;letter-spacing:-0.01em">${SITE.name}</p>
        </td>
      </tr>
      <tr>
        <td style="padding:32px">
          <h1 style="margin:0 0 16px;font-size:22px;line-height:30px;color:#0f172a">${escapeHtml(heading)}</h1>
          ${body}
          <p style="margin:32px 0 0;font-size:12px;line-height:18px;color:#64748b">
            ${footer}
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

const codeBlock = (code: string) => `
  <p style="margin:0 0 8px;font-size:14px;color:#45464d">Your verification code is</p>
  <p style="margin:0 0 16px;font-size:36px;font-weight:700;letter-spacing:.32em;color:#0f172a">${code}</p>
  <p style="margin:0;font-size:14px;line-height:22px;color:#45464d">
    It expires in 10 minutes and can only be used once.
  </p>`;

export function verificationEmail(input: {
  to: string;
  name: string;
  code: string;
  purpose: 'login' | 'signup' | 'reset';
}): MailMessage {
  const heading =
    input.purpose === 'signup'
      ? `Welcome to GHMP, ${input.name.split(' ')[0] ?? input.name}`
      : input.purpose === 'reset'
        ? 'Reset your GHMP password'
        : 'Your GHMP sign-in code';

  const intro =
    input.purpose === 'signup'
      ? 'Confirm your email address to activate your account.'
      : input.purpose === 'reset'
        ? 'Use this code to set a new password.'
        : 'Someone is signing in to your account. Use this code to finish.';

  return {
    to: input.to,
    subject:
      input.purpose === 'reset'
        ? `GHMP password reset code: ${input.code}`
        : `GHMP verification code: ${input.code}`,
    text: `${heading}\n\n${intro}\n\nCode: ${input.code}\nThis code expires in 10 minutes.\n\nIf you did not request it, ignore this email.`,
    html: shell(
      heading,
      `<p style="margin:0 0 24px;font-size:15px;line-height:24px;color:#45464d">${intro}</p>${codeBlock(input.code)}`,
    ),
  };
}

/** A visitor's message from the public contact form, relayed to the team inbox. */
export function contactEmail(input: {
  to: string;
  name: string;
  fromEmail: string;
  message: string;
}): MailMessage {
  const heading = `New message from ${input.name}`;
  return {
    to: input.to,
    subject: `Contact form: ${input.name}`,
    text: `${heading}\n\nFrom: ${input.name} <${input.fromEmail}>\n\n${input.message}`,
    html: shell(
      heading,
      `<p style="margin:0 0 8px;font-size:14px;color:#45464d">From ${escapeHtml(input.name)} &lt;${escapeHtml(input.fromEmail)}&gt;</p>
       <p style="margin:16px 0 0;font-size:15px;line-height:24px;color:#1b1b1d;white-space:pre-wrap">${escapeHtml(input.message)}</p>`,
    ),
  };
}

/** Sent to each person an admin imports, with the link that activates their account. */
export function inviteEmail(input: {
  to: string;
  name: string;
  role: string;
  claimUrl: string;
}): MailMessage {
  const firstName = input.name.split(' ')[0] ?? input.name;
  const heading = `${firstName}, your GHMP ${input.role} account is ready`;
  const intro = `Your application has been reviewed and you've been added to GHMP as a ${input.role}. Set a password to activate your account and sign in.`;
  return {
    to: input.to,
    subject: 'Activate your GHMP account',
    text: `${heading}\n\n${intro}\n\n${input.claimUrl}\n\nThis link expires in 14 days and can only be used once.`,
    html: shell(
      heading,
      `<p style="margin:0 0 24px;font-size:15px;line-height:24px;color:#45464d">${escapeHtml(intro)}</p>
       <p style="margin:0 0 24px">
         <a href="${input.claimUrl}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:999px;font-size:14px;font-weight:600">
           Activate your account
         </a>
       </p>
       <p style="margin:0;font-size:13px;line-height:20px;color:#64748b">
         This link expires in 14 days and can only be used once. If the button doesn't work, paste this into your browser:<br>
         <span style="word-break:break-all">${escapeHtml(input.claimUrl)}</span>
       </p>`,
    ),
  };
}

export function welcomeEmail(input: { to: string; name: string; role: string }): MailMessage {
  const heading = `Your ${input.role} console is ready`;
  return {
    to: input.to,
    subject: 'Welcome to GHMP Career Intelligence',
    text: `${heading}\n\nYour account is active. Sign in to see your mentorship health, roadmap and matches.`,
    html: shell(
      heading,
      `<p style="margin:0 0 16px;font-size:15px;line-height:24px;color:#45464d">
         Your account is active. Sign in to track mentorship health, career milestones and AI-matched opportunities.
       </p>`,
    ),
  };
}
