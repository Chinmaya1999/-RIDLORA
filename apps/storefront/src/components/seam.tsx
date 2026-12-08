'use client';

import { BRANDS, GARMENTS, GARMENT_COLOURS } from '@platform/shared';
import { COLOUR_CODES, GARMENT_TYPES, type BrandCode, type ColourCode, type GarmentType } from '@platform/types';
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type AnimationPlaybackControls } from 'motion/react';
import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import type { Campaign } from '../lib/campaign';
import { cutout, emblem } from '../lib/media';
import { Pattern, WORLD } from './atelier';

const clamp = (v: number) => Math.min(94, Math.max(6, v));

function World({ brand, garment, colour, campaign }: { brand: BrandCode; garment: GarmentType; colour: ColourCode; campaign: Campaign }) {
  const { word, background, font } = WORLD[brand];
  const media = campaign.video || campaign.image;
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background }}>
      <Pattern brand={brand} />
      <p aria-hidden className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[21vw] leading-none whitespace-nowrap text-[#f6f1e8]/12 select-none" style={{ fontFamily: font, fontWeight: 600 }}>{word}</p>
      {campaign.video ? (
        <video src={campaign.video} poster={campaign.image ?? undefined} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover" />
      ) : campaign.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={campaign.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : null}
      {!media && (
        <div className="absolute inset-x-0 top-[22%] bottom-[5%] flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={`${garment}-${colour}`} src={cutout(brand, garment, colour)} alt={`${BRANDS[brand].name} ${GARMENTS[garment].name} in ${GARMENT_COLOURS[colour].name}`} draggable={false} className="hang-in h-full w-auto max-w-none drop-shadow-[0_30px_45px_rgba(0,0,0,0.55)] select-none" />
        </div>
      )}
    </div>
  );
}

/** One garment, stitched down the middle: drag the seam to move between the two labels. */
export function Seam({ campaigns }: { campaigns: Record<BrandCode, Campaign> }) {
  const [garment, setGarment] = useState<GarmentType>('PULLOVER_HOODIE');
  const [colour, setColour] = useState<ColourCode>('OFF_WHITE');
  const [value, setValue] = useState(50);
  const [dragging, setDragging] = useState(false);
  const reduced = useReducedMotion();
  const x = useMotionValue(50);
  const left = useTransform(x, (v) => `${v}%`);
  const clipPath = useTransform(x, (v) => `inset(0 0 0 ${v}%)`);
  const intro = useRef<AnimationPlaybackControls | null>(null);
  useMotionValueEvent(x, 'change', (v) => setValue(Math.round(v)));

  // One sweep on arrival shows that the seam moves.
  useEffect(() => {
    if (reduced) return;
    intro.current = animate(x, [50, 76, 24, 50], { duration: 3.2, delay: 0.7, ease: 'easeInOut' });
    return () => intro.current?.stop();
  }, [reduced, x]);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    x.set(clamp(((e.clientX - box.left) / box.width) * 100));
  };
  const keys = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowLeft' ? -6 : e.key === 'ArrowRight' ? 6 : 0;
    if (!step) return;
    e.preventDefault();
    intro.current?.stop();
    x.set(clamp(x.get() + step));
  };
  const enter = (brand: BrandCode, align: string) => (
    <Link href={`/${BRANDS[brand].slug}`} className={`group flex items-center gap-3 px-4 py-4 md:px-8 ${align}`} style={{ '--thread': WORLD[brand].thread } as CSSProperties}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={emblem(brand, true)} alt="" className="h-8 w-auto md:h-11" />
      <span className="min-w-0">
        <span className="block text-[9px] uppercase tracking-[0.3em] text-(--thread) md:text-[11px]">{BRANDS[brand].audience}</span>
        <span className="block text-sm whitespace-nowrap transition-[letter-spacing] duration-500 group-hover:tracking-[0.12em] md:text-2xl" style={{ fontFamily: WORLD[brand].font }}>Shop {brand === 'RIDLORA' ? 'men' : 'women'} →</span>
      </span>
    </Link>
  );

  return (
    <section className="flex h-[calc(100svh-104px)] min-h-[600px] flex-col bg-[#0b0b0b] text-[#f6f1e8]">
      <div
        className="relative min-h-0 flex-1 cursor-ew-resize touch-pan-y overflow-hidden"
        onPointerDown={(e) => { intro.current?.stop(); e.currentTarget.setPointerCapture(e.pointerId); setDragging(true); move(e); }}
        onPointerMove={(e) => dragging && move(e)}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        <World brand="RIDLORA" garment={garment} colour={colour} campaign={campaigns.RIDLORA} />
        <motion.div className="absolute inset-0" style={{ clipPath }}>
          <World brand="MORVIKAFASHION" garment={garment} colour={colour} campaign={campaigns.MORVIKAFASHION} />
        </motion.div>

        <h1 className="pointer-events-none absolute inset-x-0 top-[4%] z-10 px-4 text-center text-[clamp(1.5rem,4.2vw,3.6rem)] leading-[1.05] text-balance uppercase drop-shadow-lg" style={{ fontFamily: 'var(--font-ridlora-display)' }}>
          Your style. <em className="normal-case" style={{ fontFamily: 'var(--font-morvika-display)' }}>Your identity.</em>
        </h1>

        <motion.div className="pointer-events-none absolute inset-y-0 w-0" style={{ left }}>
          <span aria-hidden className="stitch-line absolute inset-y-0 -left-1 w-2 opacity-70" />
          <div
            role="slider" tabIndex={0} onKeyDown={keys}
            aria-label="Move the seam between RIDLORA and MORVIKAFASHION" aria-valuemin={6} aria-valuemax={94} aria-valuenow={value}
            className="pointer-events-auto absolute top-[62%] -left-8 grid size-16 place-items-center rounded-full border border-dashed border-[#111]/50 bg-[#f6f1e8] text-center text-[#111] shadow-[0_8px_30px_rgba(0,0,0,0.5)] outline-offset-4"
          >
            <span className="text-[9px] leading-tight font-semibold tracking-[0.18em] uppercase">← →<br />Drag</span>
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-2 border-t border-dashed border-white/25 lg:grid-cols-[1fr_auto_1fr] lg:items-center">
        <div className="col-span-2 flex flex-col items-center gap-3 border-b border-dashed border-white/25 px-3 py-3 lg:order-2 lg:col-span-1 lg:border-x lg:border-b-0 lg:px-8">
          <div className="flex max-w-full gap-1 overflow-x-auto" role="group" aria-label="Garment">
            {GARMENT_TYPES.map((g) => (
              <button key={g} type="button" aria-pressed={g === garment} onClick={() => setGarment(g)} className="rounded-full px-3 py-1.5 text-[10px] tracking-[0.14em] whitespace-nowrap uppercase opacity-65 aria-pressed:bg-[#f6f1e8] aria-pressed:text-[#111] aria-pressed:opacity-100">
                {GARMENTS[g].slug.replace('-hoodies', '').replace('-', ' ')}
              </button>
            ))}
          </div>
          <div className="flex gap-3" role="group" aria-label="Colour">
            {COLOUR_CODES.map((c) => (
              <button key={c} type="button" aria-pressed={c === colour} aria-label={GARMENT_COLOURS[c].name} title={GARMENT_COLOURS[c].name} onClick={() => setColour(c)} className="spool size-8 rounded-full ring-1 ring-white/40 transition-transform aria-pressed:scale-125 aria-pressed:ring-2 aria-pressed:ring-white" style={{ backgroundColor: GARMENT_COLOURS[c].hex }} />
            ))}
          </div>
        </div>
        <div className="lg:order-1">{enter('RIDLORA', 'justify-start')}</div>
        <div className="border-l border-dashed border-white/25 lg:order-3 lg:border-0">{enter('MORVIKAFASHION', 'justify-end')}</div>
      </div>
    </section>
  );
}
