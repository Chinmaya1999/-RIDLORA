'use client';

import { BRANDS, GARMENTS, GARMENT_COLOURS, formatINR } from '@platform/shared';
import { BRAND_CODES, GARMENT_TYPES, type BrandCode, type ColourCode, type ProductCard } from '@platform/types';
import { motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { emblem, leadColour, photosFor } from '../lib/media';
import { Hanging, Pattern, WORLD } from './atelier';

const SHOT_NAMES = ['Full look', 'Closer', 'Stitching'];
const CURTAIN = 'repeating-linear-gradient(90deg, rgb(0 0 0 / 0.42) 0, rgb(255 255 255 / 0.08) 14px, rgb(0 0 0 / 0.42) 30px)';

/** One mirror, one model at a time: pick a label, a hanger and a thread, and the curtain redresses them. */
export function FittingRoom({ products }: { products: ProductCard[] | null }) {
  const sides = BRAND_CODES.map((brand) => ({
    brand,
    pieces: GARMENT_TYPES.flatMap((g) => products?.find((p) => p.brand === brand && p.garmentType === g && p.photos.length) ?? []),
  })).filter((s) => s.pieces.length);

  const [brand, setBrand] = useState<BrandCode>(sides[0]?.brand ?? 'RIDLORA');
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<ColourCode | null>(null);
  const [shot, setShot] = useState(0);
  const side = sides.find((s) => s.brand === brand) ?? sides[0];
  const piece = side?.pieces[index] ?? side?.pieces[0];
  const colour = piece ? (picked ?? leadColour(piece)) : 'JET_BLACK';
  const photos = piece ? photosFor(piece, colour) : [];
  const photo = photos[shot] ?? photos[0];
  const reduced = useReducedMotion();

  // The picture changes only while the curtain is closed.
  const [shown, setShown] = useState(photo?.url);
  const closed = !reduced && shown !== photo?.url;
  useEffect(() => {
    if (!photo) return;
    const next = new Image();
    next.src = photo.url;
    const timer = setTimeout(() => setShown(photo.url), reduced ? 0 : 420);
    return () => clearTimeout(timer);
  }, [photo, reduced]);

  if (!side || !piece || !photo) return null;
  const world = WORLD[side.brand];
  const photographed = [...new Set(piece.photos.flatMap((p) => (p.colour ? [p.colour] : [])))];
  const detail = photos[2];
  const href = `/${BRANDS[side.brand].slug}/product/${piece.slug}?colour=${GARMENT_COLOURS[colour].slug}`;
  const choose = (nextIndex: number) => { setIndex(nextIndex); setPicked(null); setShot(0); };

  return (
    <section aria-label="Fitting room" data-brand={side.brand} className="relative overflow-hidden px-4 py-16 text-[#f4efe4] transition-[background] duration-700 md:px-8 md:py-24" style={{ background: world.background }}>
      <Pattern brand={side.brand} />
      <div className="relative mx-auto max-w-[1300px]">
        <header className="text-center">
          <p className="text-[11px] tracking-[0.4em] uppercase opacity-70">The fitting room</p>
          <h2 className="display mt-3 text-4xl !uppercase md:text-6xl">Step behind the curtain</h2>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            {sides.map((s) => (
              <button key={s.brand} type="button" aria-pressed={s.brand === side.brand} onClick={() => { setBrand(s.brand); choose(0); }} className="stitched flex items-center gap-3 bg-[#f4efe4] px-6 py-3 text-[#1b1916] opacity-60 transition aria-pressed:-translate-y-1 aria-pressed:opacity-100 aria-pressed:shadow-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={emblem(s.brand)} alt="" className="h-7 w-auto" />
                <span className="text-xs tracking-[0.2em] uppercase">{BRANDS[s.brand].name}</span>
              </button>
            ))}
          </div>
        </header>

        <div className="mt-12 grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)_minmax(0,1fr)]">
          {/* Hangers */}
          <ul className="rail-rod order-2 grid grid-cols-4 gap-2 lg:order-1 lg:grid-cols-2 lg:gap-x-3 lg:gap-y-6">
            {side.pieces.map((p, i) => (
              <li key={p.slug} className="min-w-0">
                <button type="button" aria-pressed={p.slug === piece.slug} onClick={() => choose(i)} className="swing block w-full rounded-sm bg-[#f4efe4]/10 p-1 pb-2 transition aria-pressed:translate-y-2 aria-pressed:bg-[#f4efe4] aria-pressed:text-[#1b1916] lg:p-3">
                  <Hanging brand={side.brand} garment={p.garmentType} colour={leadColour(p)} alt="" />
                  <span className="mt-1 block text-[9px] leading-tight tracking-[0.12em] uppercase lg:text-[11px]">{GARMENTS[p.garmentType].name}</span>
                </button>
              </li>
            ))}
          </ul>

          {/* Mirror */}
          <figure className="order-1 mx-auto w-full max-w-[420px] lg:order-2">
            <div className="relative rounded-t-full bg-[linear-gradient(135deg,#f3dfae,#8d6c32_38%,#e8cd8f_62%,#6f5224)] p-3 shadow-[0_40px_60px_rgb(0_0_0/0.5)]">
              <Link href={href} className="relative block aspect-[3/5] overflow-hidden rounded-t-full bg-[#b3a396]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={shown} alt={photo.alt} className="h-full w-full object-cover" />
                {['left-0 origin-left', 'right-0 origin-right'].map((edge) => (
                  <motion.span key={edge} aria-hidden className={`absolute inset-y-0 w-[51%] ${edge}`} style={{ backgroundColor: side.brand === 'RIDLORA' ? '#2c4a3c' : '#6e2f45', backgroundImage: CURTAIN }} initial={false} animate={{ scaleX: closed ? 1 : 0.07 }} transition={{ duration: 0.42, ease: [0.7, 0, 0.3, 1] }} />
                ))}
                <span aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_35%,rgb(255_255_255/0.12)_45%,transparent_55%)]" />
              </Link>
              {detail && (
                <button type="button" onClick={() => setShot(shot === 2 ? 0 : 2)} aria-label={shot === 2 ? 'Show the full look' : 'Look closely at the stitching'} className="absolute right-0 -bottom-6 h-28 w-28 overflow-hidden rounded-full border-4 border-[#d9bd7f] shadow-2xl transition-transform hover:scale-110 md:-right-8 md:h-32 md:w-32">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={(shot === 2 ? photos[0] : detail)!.url} alt="" className="h-full w-full object-cover" />
                </button>
              )}
            </div>
            {photos.length > 1 && (
              <div className="mt-9 flex justify-center gap-5 text-[11px] tracking-[0.2em] uppercase">
                {photos.slice(0, 3).map((p, i) => (
                  <button key={p.url} type="button" aria-pressed={p === photo} onClick={() => setShot(i)} className="border-b border-dashed border-transparent pb-1 opacity-55 aria-pressed:border-current aria-pressed:opacity-100">{SHOT_NAMES[i]}</button>
                ))}
              </div>
            )}
          </figure>

          {/* Swing tag */}
          <div className="tag-shadow order-3 mx-auto w-full max-w-xs lg:rotate-2">
            <div className="paper-tag px-6 pt-12 pb-7 text-center text-ink" aria-live="polite">
              <p className="text-[10px] tracking-[0.35em] text-muted uppercase">{BRANDS[side.brand].name}</p>
              <h3 className="display mt-2 text-2xl">{piece.name}</h3>
              <p className="mt-3 text-lg">{formatINR(piece.price)}</p>
              {piece.isSample && <p className="text-[11px] text-muted">sample price</p>}
              {photographed.length > 0 && (
                <div className="thread mt-5 pt-4">
                  <p className="text-[10px] tracking-[0.3em] uppercase">Thread: {GARMENT_COLOURS[colour].name}</p>
                  <div className="mt-3 flex justify-center gap-3">
                    {photographed.map((c) => (
                      <button key={c} type="button" aria-label={GARMENT_COLOURS[c].name} aria-pressed={c === colour} onClick={() => { setPicked(c); setShot(0); }} className="h-10 w-8 border-y-[5px] border-[#c9a56b] aria-pressed:-translate-y-1 aria-pressed:shadow-lg" style={{ backgroundColor: GARMENT_COLOURS[c].hex, backgroundImage: 'repeating-linear-gradient(0deg, rgb(255 255 255 / 0.16) 0 1px, transparent 1px 3px)' }} />
                    ))}
                  </div>
                </div>
              )}
              <Link href={href} className="stitch-btn mt-6 block bg-[#1b1916] px-4 py-3 text-xs tracking-[0.2em] text-[#f4efe4] uppercase">Take it home</Link>
            </div>
          </div>
        </div>

        {photo.concept && <p className="mt-10 text-center text-xs opacity-65">Models and photographs are AI-generated concepts. Finished garments may differ.</p>}
      </div>
    </section>
  );
}
