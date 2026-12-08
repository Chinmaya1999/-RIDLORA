'use client';

import type { ProductCard } from '@platform/types';
import { useReady, useShop } from '../lib/store';
import { ProductGrid } from './product-card';

export function Wishlist({ products }: { products: ProductCard[] }) {
  const ready = useReady();
  const ids = useShop((s) => s.wishlist);
  if (!ready) return null;
  const saved = products.filter((p) => ids.includes(`${p.brand === 'RIDLORA' ? 'men' : 'women'}/${p.slug}`));
  return saved.length ? <ProductGrid products={saved} /> : <p className="py-16 text-center text-muted">Nothing saved yet. Tap the heart on any piece.</p>;
}
