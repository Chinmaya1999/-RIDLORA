import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const base = process.env.SITE_URL ?? 'http://localhost:3000';
  return process.env.ALLOW_INDEXING === 'true'
    ? { rules: { userAgent: '*', allow: '/', disallow: ['/account', '/checkout', '/cart', '/order'] }, sitemap: `${base}/sitemap.xml` }
    : { rules: { userAgent: '*', disallow: '/' } };
}
