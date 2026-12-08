'use client';

import { BRANDS, GARMENT_COLOURS, formatINR } from '@platform/shared';
import type { ProductCard } from '@platform/types';
import Link from 'next/link';
import { useRef } from 'react';
import { cutout } from '../lib/media';
import { ProductGrid } from './product-card';

/** New pieces hang on a shop rail, each with a paper swing tag. */
export function Rail({ products }: { products: ProductCard[] | null }) {
  const track = useRef<HTMLUListElement>(null);
  if (!products?.length) return <ProductGrid products={products} />;
  // Alternate the two labels along the rail.
  const [first = [], second = []] = ['RIDLORA', 'MORVIKAFASHION'].map((brand) => products.filter((p) => p.brand === brand));
  const hung = Array.from({ length: Math.max(first.length, second.length) }, (_, i) => [first[i], second[i]]).flat().filter((p) => p !== undefined);
  const slide = (direction: number) => track.current?.scrollBy({ left: direction * track.current.clientWidth * 0.7, behavior: 'smooth' });

  return (
    <div className="relative">
      <ul ref={track} className="flex snap-x gap-2 overflow-x-auto px-4 pb-8 [scrollbar-width:none] md:px-8">
        {hung.map((p, i) => {
          const colour = p.colours[(i * 3) % p.colours.length] ?? 'JET_BLACK';
          const href = `/${BRANDS[p.brand].slug}/product/${p.slug}?colour=${GARMENT_COLOURS[colour].slug}`;
          return (
            <li key={`${p.brand}-${p.slug}`} className="rail-rod w-[68vw] shrink-0 snap-center sm:w-[38vw] lg:w-[22vw] lg:max-w-[330px]">
              <Link href={href} className="swing block">
                <span aria-hidden className="hanger" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cutout(p.brand, p.garmentType, colour)} alt={`${p.name} in ${GARMENT_COLOURS[colour].name}`} loading="lazy" className="relative aspect-[4/5] w-full drop-shadow-[0_18px_18px_rgba(30,20,10,0.28)]" />
                <span className="swing-tag mx-auto block w-[80%] bg-[#fffdf8] px-4 pt-6 pb-4 text-center text-[#141414] shadow-md">
                  <span className="block text-[9px] tracking-[0.3em] uppercase opacity-60">{BRANDS[p.brand].name}</span>
                  <span className="mt-1 block text-sm">{p.name}</span>
                  <span className="mt-2 block border-t border-dashed border-black/30 pt-2 text-base">{formatINR(p.price)}</span>
                  {p.isSample && <span className="block text-[10px] opacity-60">sample price</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="flex justify-center gap-3">
        <button type="button" onClick={() => slide(-1)} aria-label="Previous pieces" className="size-12 rounded-full border border-current">←</button>
        <button type="button" onClick={() => slide(1)} aria-label="More pieces" className="size-12 rounded-full border border-current">→</button>
      </div>
    </div>
  );
}
