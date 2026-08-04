/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Hides the floating dev-mode badge in the corner of the viewport.
  devIndicators: false,
  eslint: {
    dirs: ['src'],
  },
};

export default nextConfig;
