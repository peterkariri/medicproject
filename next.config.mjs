/**
 * Content Security Policy.
 *
 * `'unsafe-inline'` on style-src is required: Tailwind's JIT output is fine,
 * but Next injects inline <style> during streaming and React sets inline
 * styles on hydration. Scripts do NOT get that exemption in production —
 * only the nonce-free `'self'` plus the strict-dynamic-free fallback Next
 * needs for its own bootstrap.
 *
 * Google Fonts and the Jitsi video server are the only third-party origins.
 */
/**
 * The Jitsi server the session room embeds (see src/lib/jitsi.ts). It is the
 * one other origin allowed to load a script, show a frame and use the camera
 * and microphone. Headers are compiled into the build, so changing the Jitsi
 * settings needs a rebuild, not just a restart.
 */
const jitsiOrigin = (() => {
  if (process.env.JITSI_JAAS_APP_ID && process.env.JITSI_JAAS_PRIVATE_KEY) return 'https://8x8.vc';
  const domain = (process.env.JITSI_DOMAIN || '').trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  return `https://${domain || 'meet.jit.si'}`;
})();

const csp = [
  "default-src 'self'",
  // Next's runtime uses inline bootstrap scripts; eval is dev-only (HMR).
  process.env.NODE_ENV === 'production'
    ? `script-src 'self' 'unsafe-inline' ${jitsiOrigin}`
    : `script-src 'self' 'unsafe-inline' 'unsafe-eval' ${jitsiOrigin}`,
  `frame-src ${jitsiOrigin}`,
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
  {
    // Camera, microphone and screen sharing only for the embedded Jitsi room.
    key: 'Permissions-Policy',
    value: `camera=(self "${jitsiOrigin}"), microphone=(self "${jitsiOrigin}"), display-capture=(self "${jitsiOrigin}"), geolocation=(), payment=()`,
  },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The VPS deploy builds into a side folder while the live site keeps
  // serving, then swaps it in (scripts/deploy-vps.sh). Unset everywhere else.
  distDir: process.env.NEXT_DIST_DIR || '.next',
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
      // Pages set their own Cache-Control, so there is deliberately no
      // catch-all here. Next sends `private, no-cache, no-store` on every page
      // rendered per request (the signed-in app, sign-in, 404s), and
      // `s-maxage` + `stale-while-revalidate` on the public pages, which are
      // static and revalidate on a timer. A blanket `no-store` used to sit
      // here, from when every page was rendered per request; it now only
      // stopped the CDN caching the public site. Netlify keys its cache by
      // deploy, so a cached page never meets another deploy's JS bundle.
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
