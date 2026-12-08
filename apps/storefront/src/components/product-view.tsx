'use client';

import { BRANDS, GARMENT_COLOURS, SHIPPING, formatINR } from '@platform/shared';
import type { ColourCode, ProductDetail, SizeCode } from '@platform/types';
import { Button, buttonStyles } from '@platform/ui';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '../lib/client';
import { VIEWS, type View, mockup, photosFor } from '../lib/media';
import { useReady, useShop } from '../lib/store';
import { Hanging, Pattern } from './atelier';
import { Icon } from './chrome';

interface Review { rating: number; body: string | null; name: string }

export function ProductView({ product, initialColour }: { product: ProductDetail; initialColour: ColourCode }) {
  const [colour, setColour] = useState(initialColour);
  const [view, setView] = useState<View>('front');
  const [shot, setShot] = useState(0);
  const [size, setSize] = useState<SizeCode | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const router = useRouter();
  const add = useShop((s) => s.add);
  const setOpen = useShop((s) => s.setOpen);
  const section = BRANDS[product.brand].slug;
  const id = `${section}/${product.slug}`;
  const ready = useReady();
  const wished = useShop((s) => s.wishlist.includes(id));
  const toggle = useShop((s) => s.toggleWish);
  const sizes = product.variants.filter((v) => v.colour === colour);

  useEffect(() => {
    api<Review[]>(`/reviews/${product.id}`).then(setReviews).catch(() => setReviews([]));
  }, [product.id]);

  function addToBag(buyNow: boolean) {
    if (!size || !sizes.find((s) => s.size === size)?.inStock) return setError('Please choose an available size.');
    setError('');
    add({ photo: photos[0]?.url, brand: product.brand, section, slug: product.slug, name: product.name, garment: product.garmentType, colour, size, quantity, price: product.price });
    if (buyNow) {
      setOpen(false);
      router.push('/checkout');
    }
  }

  const photos = photosFor(product, colour);
  const photo = photos[Math.min(shot, photos.length - 1)];
  const image = photo?.url ?? mockup(product.brand, product.garmentType, colour, view);

  return (
    <div className="mx-auto grid max-w-[1500px] grid-cols-[minmax(0,1fr)] gap-10 px-4 py-8 md:grid-cols-[1.35fr_1fr] md:px-8">
      <div className="flex min-w-0 flex-col md:flex-row md:items-start md:gap-3">
        <div className="order-2 mt-3 grid grid-cols-3 gap-3 md:order-1 md:mt-0 md:flex md:w-24 md:shrink-0 md:flex-col">
          {photos.length
            ? photos.map((p, i) => (
                <button key={p.url} type="button" onClick={() => { setShot(i); setZoom(null); }} aria-pressed={p === photo} aria-label={`Photo ${i + 1}`} className="aspect-[4/5] min-w-0 overflow-hidden aria-pressed:outline-2 aria-pressed:outline-ink">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt="" className="h-full w-full object-cover" />
                </button>
              ))
            : VIEWS.map((v) => (
                <button key={v} type="button" onClick={() => setView(v)} aria-pressed={v === view} aria-label={`${v} view`} className="card-cloth aspect-[4/5] min-w-0 overflow-hidden aria-pressed:outline-2 aria-pressed:outline-ink">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mockup(product.brand, product.garmentType, colour, v)} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
        </div>
        <figure className="order-1 min-w-0 flex-1 md:order-2">
          <div
            data-brand={product.brand}
            className="card-cloth stitched relative aspect-[4/5] overflow-hidden text-[#3a342b] md:cursor-zoom-in"
            onPointerMove={(e) => {
              if (e.pointerType !== 'mouse') return;
              const r = e.currentTarget.getBoundingClientRect();
              setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
            }}
            onPointerLeave={() => setZoom(null)}
            onClick={() => setZoom((z) => (z ? null : { x: 60, y: 40 }))}
          >
            <Pattern brand={product.brand} opacity={0.12} ink="#6b5a45" />
            <AnimatePresence initial={false}>
              <motion.div key={image} initial={{ opacity: 0, rotate: 3 }} animate={{ opacity: 1, rotate: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.55 }} style={{ transformOrigin: '50% 0%' }} className="absolute inset-0">
                <div className="h-full w-full transition-transform duration-300" style={zoom ? { transform: 'scale(2.1)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}>
                  {photo || view === 'detail' ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={image} alt={`${product.name}, ${GARMENT_COLOURS[colour].name}`} className="h-full w-full object-cover" />
                  ) : (
                    <Hanging brand={product.brand} garment={product.garmentType} colour={colour} view={view === 'back' ? 'back' : 'front'} alt={`${product.name}, ${GARMENT_COLOURS[colour].name}, ${view} view`} className="h-full w-full" />
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
          <figcaption className="mt-3 text-center text-xs text-muted">Hover or tap to zoom{photo ? (photo.concept && ' · AI-generated concept photo; the finished garment may differ.') : ' · Drawing: this colour has not been photographed yet.'}</figcaption>
        </figure>
      </div>

      <div className="tag-shadow min-w-0 md:sticky md:top-32 md:self-start">
        <div className="paper-tag px-4 pt-12 pb-6 md:px-8">
        <p className="text-[11px] uppercase tracking-[0.35em] text-muted">{BRANDS[product.brand].name}</p>
        <h1 className="display mt-2 text-3xl md:text-5xl">{product.name}</h1>
        <p className="mt-4 text-2xl">
          {formatINR(product.price)}
          {product.compareAtPrice && <s className="ml-3 text-base text-muted">{formatINR(product.compareAtPrice)}</s>}
        </p>
        <p className="text-xs text-muted">Inclusive of GST{product.isSample && ' · sample price'}</p>

        <p className="mt-8 text-[11px] uppercase tracking-[0.25em]">Colour: {GARMENT_COLOURS[colour].name}</p>
        <div className="mt-3 flex gap-3">
          {product.colours.map((c) => (
            <button key={c} type="button" onClick={() => { setColour(c); setSize(null); setShot(0); setZoom(null); }} aria-label={GARMENT_COLOURS[c].name} aria-pressed={c === colour} className="spool size-11 rounded-full ring-1 ring-black/25 transition-transform aria-pressed:scale-110 aria-pressed:ring-2 aria-pressed:ring-ink aria-pressed:ring-offset-4 aria-pressed:ring-offset-raised" style={{ backgroundColor: GARMENT_COLOURS[c].hex }} />
          ))}
        </div>

        <div className="mt-8 flex justify-between text-[11px] uppercase tracking-[0.25em]">
          <span>Size</span>
          <Link href="/size-guide" className="underline">Size guide</Link>
        </div>
        <div className="mt-3 grid grid-cols-6 gap-1.5">
          {sizes.map((v) => (
            <button key={v.size} type="button" disabled={!v.inStock} onClick={() => { setSize(v.size); setError(''); }} aria-pressed={size === v.size} className="size-chip text-sm transition-transform hover:-translate-y-0.5 aria-pressed:!bg-ink aria-pressed:text-surface disabled:text-muted disabled:line-through disabled:opacity-40 disabled:hover:translate-y-0">
              {v.size}
            </button>
          ))}
        </div>
        <p role="alert" className="mt-2 min-h-5 text-sm text-red-700">{error}</p>

        <div className="flex gap-2">
          <select aria-label="Quantity" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} className="h-13 border border-line bg-transparent px-3">
            {[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}
          </select>
          <Button size="lg" className="min-w-0 flex-1 max-[360px]:!px-2 max-[360px]:!tracking-normal" onClick={() => addToBag(false)}>Add to bag</Button>
          <button type="button" onClick={() => toggle(id)} aria-pressed={ready && wished} aria-label="Save to wishlist" className="grid size-13 place-items-center border border-line">
            <Icon name="heart" className={ready && wished ? 'size-5 fill-current' : 'size-5'} />
          </button>
        </div>
        <Button size="lg" variant="outline" className="mt-2 w-full" onClick={() => addToBag(true)}>Buy now</Button>
        {product.customisable && (
          <Link href={`/design?product=${section}/${product.slug}&colour=${colour}`} className={`${buttonStyles({ variant: 'outline', size: 'lg' })} mt-2 w-full border-dashed`}>
            Customise this piece
          </Link>
        )}

        <ul className="mt-6 space-y-1 text-sm text-muted">
          <li>Free delivery above {formatINR(SHIPPING.freeFrom)}, otherwise {formatINR(SHIPPING.fee)}.</li>
          <li>Delivery dates are confirmed by email or phone after ordering.</li>
        </ul>
        <div className="mt-8 divide-y divide-line border-y border-line">
          {[['Description', product.description], ['Fabric', product.fabricDetails ?? 'Details to be confirmed.'], ['Care', product.careDetails ?? 'Details to be confirmed.']].map(([title, body], i) => (
            <details key={title} open={i === 0} className="py-4">
              <summary className="cursor-pointer text-[11px] uppercase tracking-[0.25em]">{title}</summary>
              <p className="mt-3 text-sm text-muted">{body}</p>
            </details>
          ))}
          <details className="py-4">
            <summary className="cursor-pointer text-[11px] uppercase tracking-[0.25em]">Reviews ({reviews.length})</summary>
            {reviews.length === 0 && <p className="mt-3 text-sm text-muted">No reviews yet. Buyers can review from their account after delivery.</p>}
            {reviews.map((r, i) => (
              <p key={i} className="mt-3 text-sm">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)} <b>{r.name}</b><br /><span className="text-muted">{r.body}</span></p>
            ))}
          </details>
        </div>
        </div>
      </div>
    </div>
  );
}
