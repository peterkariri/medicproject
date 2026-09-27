/**
 * Content Security Policy.
 *
 * `'unsafe-inline'` on style-src is required: Tailwind's JIT output is fine,
 * but Next injects inline <style> during streaming and React sets inline
 * styles on hydration. Scripts do NOT get that exemption in production —
 * only the nonce-free `'self'` plus the strict-dynamic-free fallback Next
 * needs for its own bootstrap.
 *
 * Google Fonts are the only third-party origin the app talks to.
 */
const csp = [
  "default-src 'self'",
  // Next's runtime uses inline bootstrap scripts; eval is dev-only (HMR).
  process.env.NODE_ENV === 'production'
    ? "script-src 'self' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  // The app calls only its own API routes from the browser.
  "connect-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  'upgrade-insecure-requests',
].join('; ');

/**
 * Applied to every response, including SSR pages and API routes.
 *
 * These previously lived only in `netlify.toml`, which meant they were applied
 * by the CDN edge and not carried by dynamically rendered responses — so the
 * authenticated part of the app, the part that actually matters, shipped
 * without them.
 */
const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Hides the floating dev-mode badge in the corner of the viewport.
  devIndicators: false,
  eslint: {
    dirs: ['src'],
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      {
        // Nothing behind the session cookie should ever sit in a shared cache.
        source: '/api/:path*',
        headers: [{ key: 'Cache-Control', value: 'no-store, must-revalidate' }],
      },
      {
        // Every page is `dynamic = 'force-dynamic'` and re-renders per request
        // — but that's a Next.js instruction, not an HTTP header, and without
        // an explicit Cache-Control a CDN edge is free to apply its own
        // default heuristics to a 200 HTML response. A stale cached shell
        // served alongside a fresh JS bundle (or vice versa) is exactly what
        // produces a hydration mismatch that only shows up on the deployed
        // edge and never locally, where there is no cache layer at all.
        // Excludes the fingerprinted, genuinely-immutable build output.
        source: '/((?!_next/static|_next/image|images/).*)',
        headers: [{ key: 'Cache-Control', value: 'no-store, must-revalidate' }],
      },
      {
        // Static marketing imagery from `public/images`. This previously came
        // from netlify.toml, which Vercel does not read — without it the
        // catch-all above would apply `no-store` and re-fetch every photo on
        // every page view. Kept here rather than in a host config file so it
        // survives the next change of host.
        source: '/images/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }],
      },
    ];
  },
};

export default nextConfig;
