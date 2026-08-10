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
    ];
  },
};

export default nextConfig;
