'use client';

import { BRANDS, GARMENT_COLOURS, formatINR } from '@platform/shared';
import type { ColourCode, ProductCard } from '@platform/types';
import Link from 'next/link';
import { useState } from 'react';
import { leadColour, photosFor } from '../lib/media';
import { useReady, useShop } from '../lib/store';
import { Hanging, Pattern } from './atelier';
import { Icon } from './chrome';

export function ProductTile({ product, colour }: { product: ProductCard; colour?: ColourCode }) {
  const [picked, setPicked] = useState<ColourCode | null>(null);
  const shown = picked ?? colour ?? leadColour(product);
  const [first, second] = photosFor(product, shown);
  const section = BRANDS[product.brand].slug;
  const href = `/${section}/product/${product.slug}?colour=${GARMENT_COLOURS[shown].slug}`;
  const id = `${section}/${product.slug}`;
  const ready = useReady();
  const wished = useShop((s) => s.wishlist.includes(id));
  const toggle = useShop((s) => s.toggleWish);

  return (
    <article data-brand={product.brand} className="turn-card group !bg-transparent !bg-none">
      <div data-brand={product.brand} className="card-cloth stitched relative overflow-hidden text-[#3a342b]">
        {first ? (
          <Link href={href} aria-label={product.name} className="relative block aspect-[4/5] overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={first.url} alt={`${product.name} in ${GARMENT_COLOURS[shown].name}`} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
            {second && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={second.url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-0 transition duration-700 group-hover:opacity-100" />
            )}
          </Link>
        ) : (
          <>
            <Pattern brand={product.brand} opacity={0.1} ink="#6b5a45" />
            <Link href={href} aria-label={product.name} className="relative block px-3 pt-3 pb-8 [perspective:900px]">
              <Hanging brand={product.brand} garment={product.garmentType} colour={shown} alt={`${product.name} in ${GARMENT_COLOURS[shown].name}`} turn />
            </Link>
            <span className="absolute bottom-7 left-3 text-[9px] tracking-[0.2em] uppercase opacity-60">Drawing</span>
          </>
        )}
        <button type="button" onClick={() => toggle(id)} aria-pressed={ready && wished} aria-label="Save to wishlist" className="absolute top-4 right-4 grid size-9 place-items-center rounded-full bg-white/90 text-black shadow">
          <Icon name="heart" className={`size-4 ${ready && wished ? 'fill-current' : ''}`} />
        </button>
      </div>
      <div className="tag-shadow relative mx-auto -mt-6 w-[90%] transition-transform duration-500 group-hover:-rotate-1">
        <div className="paper-tag px-3 pt-9 pb-4 text-center">
          <p className="text-[9px] tracking-[0.3em] text-muted uppercase">{BRANDS[product.brand].name}</p>
          <h3 className="mt-1 text-sm md:text-base"><Link href={href}>{product.name}</Link></h3>
          <p className="thread mt-3 pt-3 text-base">
            {formatINR(product.price)}
            {product.compareAtPrice && <s className="ml-2 text-sm text-muted">{formatINR(product.compareAtPrice)}</s>}
          </p>
          {product.isSample && <p className="text-[10px] text-muted">sample price</p>}
          <div className="mt-3 flex justify-center gap-2">
            {product.colours.map((c) => (
              <button key={c} type="button" onClick={() => setPicked(c)} aria-label={GARMENT_COLOURS[c].name} aria-pressed={c === shown} className="spool size-5 rounded-full ring-1 ring-black/25 aria-pressed:ring-2 aria-pressed:ring-ink aria-pressed:ring-offset-2 aria-pressed:ring-offset-raised" style={{ backgroundColor: GARMENT_COLOURS[c].hex }} />
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products, colour }: { products: ProductCard[] | null; colour?: ColourCode }) {
  if (products === null) return <p role="alert" className="py-16 text-center text-muted">The catalogue is unavailable right now. Please try again shortly.</p>;
  if (products.length === 0) return <p className="py-16 text-center text-muted">No products here yet.</p>;
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-12 md:grid-cols-4 md:gap-x-5">
      {products.map((p) => <ProductTile key={`${p.brand}-${p.slug}`} product={p} colour={colour} />)}
    </div>
  );
}
