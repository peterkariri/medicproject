import { describe, expect, it } from 'vitest';
import { contactEmail, verificationEmail } from '@/lib/auth/mailer';

describe('contactEmail', () => {
  it('carries the visitor-supplied name, address and message through', () => {
    const email = contactEmail({
      to: 'hello@ghmp.health',
      name: 'Jane Doe',
      fromEmail: 'jane@example.org',
      message: 'Interested in becoming a mentor.',
    });

    expect(email.to).toBe('hello@ghmp.health');
    expect(email.text).toContain('Jane Doe');
    expect(email.text).toContain('jane@example.org');
    expect(email.text).toContain('Interested in becoming a mentor.');
  });

  // The message body is a visitor-controlled string rendered into an HTML
  // email — without escaping, a submission containing markup would inject
  // arbitrary HTML into what the team's mail client renders.
  it('escapes HTML in the visitor-supplied name and message', () => {
    const email = contactEmail({
      to: 'hello@ghmp.health',
      name: '<img src=x onerror=alert(1)>',
      fromEmail: 'attacker@example.org',
      message: '<script>alert("xss")</script>',
    });

    expect(email.html).not.toContain('<img src=x onerror=alert(1)>');
    expect(email.html).not.toContain('<script>alert("xss")</script>');
    expect(email.html).toContain('&lt;script&gt;');
    expect(email.html).toContain('&lt;img');
  });
});

describe('verificationEmail', () => {
  // The signup name flows straight from the public signup form into this
  // template's heading with no escaping upstream (sanitizeString only trims
  // and caps length) — the shared `shell()` wrapper is what has to catch it.
  it('escapes an HTML-bearing signup name in the heading', () => {
    const email = verificationEmail({
      to: 'someone@example.org',
      name: '<img src=x onerror=alert(1)>',
      code: '123456',
      purpose: 'signup',
    });

    expect(email.html).not.toContain('<img src=x onerror=alert(1)>');
    expect(email.html).toContain('&lt;img');
  });
});
