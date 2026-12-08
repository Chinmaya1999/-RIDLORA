import { join } from 'node:path';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@platform/ui'],
  turbopack: { root: join(import.meta.dirname, '../..') },
  poweredByHeader: false,
  devIndicators: false,
  // On macOS with a FAT32/exFAT drive, "._" sidecar files land in Next's image cache and get served
  // instead of the picture. Linux deployments keep optimisation.
  images: { formats: ['image/avif', 'image/webp'], unoptimized: process.platform === 'darwin' },
  // The browser talks to the API through this site, so the session cookie stays first-party.
  async rewrites() {
    const api = process.env.API_URL ?? 'http://localhost:4000/api/v1';
    const admin = process.env.ADMIN_URL ?? 'http://localhost:3001';
    return [
      { source: '/api/v1/:path*', destination: `${api}/:path*` },
      { source: '/admin', destination: `${admin}/admin` },
      { source: '/admin/:path*', destination: `${admin}/admin/:path*` },
    ];
  },
  async headers() {
    const rules = [{ source: '/:path*', headers: securityHeaders }];
    // Development file names do not change with their content, and Safari can keep showing an old
    // stylesheet. Production names carry a content hash, so this applies to development only.
    if (process.env.NODE_ENV === 'development') {
      rules.push({ source: '/_next/static/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] });
    }
    return rules;
  },
};

export default nextConfig;
