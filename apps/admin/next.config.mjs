import { join } from 'node:path';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'same-origin' },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  basePath: '/admin',
  transpilePackages: ['@platform/ui'],
  turbopack: { root: join(import.meta.dirname, '../..') },
  poweredByHeader: false,
  async rewrites() {
    const api = process.env.API_URL ?? 'http://localhost:4000/api/v1';
    return [{ source: '/api/v1/:path*', destination: `${api}/:path*`, basePath: false }];
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
