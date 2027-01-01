import type { NextConfig } from 'next';

const apiOrigin = (process.env.API_ORIGIN ?? 'http://localhost:4000').replace(/\/+$/, '');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
    ],
  },
  async redirects() {
    // Older Stripe return addresses. The result page reads the real status from the API, and the
    // query (bookingId, session_id) is carried over.
    return [
      { source: '/booking/success', destination: '/checkout/result', permanent: false },
      { source: '/booking/cancel', destination: '/checkout/result?cancelled=true', permanent: false },
    ];
  },
  async rewrites() {
    // Optional same-origin API proxy rewrite for local/preview environments.
    // The API uses Authorization: Bearer tokens only. The session cookie is limited to /api/auth
    // (src/app/api/auth), so it is never forwarded here (ADR-18 Option W1).
    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiOrigin}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
