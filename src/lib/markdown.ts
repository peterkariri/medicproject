/**
 * The link check behind the Markdown renderer.
 *
 * Kept out of the component so it can be tested directly: an anchor's `href`
 * is the one place a Markdown subset parser can still be made to execute
 * something, since everything else it emits is a React element and cannot
 * become markup.
 *
 * Allows site-relative paths, fragments, http(s) and mailto. Everything else
 * — `javascript:`, `data:`, `vbscript:`, and any scheme added to browsers
 * later — is refused, and the renderer falls back to showing the link as
 * literal text.
 */
export function safeHref(raw: string): string | null {
  const href = raw.trim();
  if (!href) return null;

  // A leading control character or whitespace would otherwise let
  // "\njavascript:alert(1)" slip past a naive scheme test, because browsers
  // strip those before parsing the URL.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(href)) return null;

  // A site-relative path, but never "//host" or "/\\host": a browser reads
  // both as protocol-relative and goes off-site, which is the same trap
  // `safeNextPath` guards in `roles.ts`.
  if (href.startsWith('//') || href.startsWith('/\\')) return null;
  if (href.startsWith('/') || href.startsWith('#')) return href;
  if (/^https?:\/\//i.test(href)) return href;
  if (/^mailto:[^\s]+@[^\s]+$/i.test(href)) return href;
  return null;
}
