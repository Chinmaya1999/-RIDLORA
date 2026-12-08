import { BRANDS } from '@platform/shared';
import type { Metadata } from 'next';
import { Studio } from '../../components/studio';
import { getProduct, listProducts } from '../../lib/api';

export const metadata: Metadata = { title: 'Design Studio', description: 'Design your own T-shirt or hoodie.' };

export default async function DesignPage({ searchParams }: { searchParams: Promise<{ product?: string; colour?: string; template?: string; edit?: string }> }) {
  const cards = (await listProducts({ limit: '60' })) ?? [];
  const products = (await Promise.all(cards.map((c) => getProduct(BRANDS[c.brand].slug, c.slug))))
    .flatMap((p) => (p?.customisable ? [p] : []))
    .sort((a, b) => a.brand.localeCompare(b.brand) * -1 || a.price - b.price);
  if (!products.length) return <p className="py-24 text-center text-muted">The Design Studio is unavailable right now.</p>;
  return (
    <>
      <h1 className="sr-only">Design Studio</h1>
      <Studio products={products} query={await searchParams} />
    </>
  );
}
