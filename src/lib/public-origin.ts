/**
 * The address links in emails point at. SITE_URL when set; otherwise the
 * address the visitor used, as the proxy in front of the app reports it.
 * Behind a proxy the app itself may only see localhost, and a letter with a
 * localhost link is useless to the person who gets it.
 */
export function publicOrigin(request: Request): string {
  const explicit = process.env.SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, '');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  const proto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  if (host) return `${proto || (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? 'http' : 'https')}://${host}`;
  return new URL(request.url).origin;
}
