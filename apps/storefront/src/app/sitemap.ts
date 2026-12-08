import { BRANDS, GARMENTS } from '@platform/shared';
import { BRAND_CODES, GARMENT_TYPES } from '@platform/types';
import type { MetadataRoute } from 'next';
import { listProducts } from '../lib/api';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.SITE_URL ?? 'http://localhost:3000';
  const pages = ['/', '/design', '/designs', '/about', ...BRAND_CODES.flatMap((c) => [`/${BRANDS[c].slug}`, ...GARMENT_TYPES.map((g) => `/${BRANDS[c].slug}/${GARMENTS[g].slug}`)])];
  const products = ((await listProducts({ limit: '60' })) ?? []).filter((p) => !p.isSample).map((p) => `/${BRANDS[p.brand].slug}/product/${p.slug}`);
  return [...pages, ...products].map((path) => ({ url: `${base}${path}` }));
}
