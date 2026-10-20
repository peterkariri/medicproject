export function validateEmail(email: unknown): email is string {
  if (typeof email !== 'string') return false;
  const s = email.trim();
  // simple RFC-like check
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 254;
}

export function validatePassword(pw: unknown): pw is string {
  if (typeof pw !== 'string') return false;
  // The ceiling stops a multi-megabyte "password" from being fed to scrypt;
  // 1,024 is far beyond any passphrase or password manager's output.
  return pw.length >= 10 && pw.length <= 1024;
}

export function sanitizeString(input: unknown, max = 1024): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, max);
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
