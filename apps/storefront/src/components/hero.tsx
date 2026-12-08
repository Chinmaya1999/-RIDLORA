'use client';

import { BRANDS } from '@platform/shared';
import { BRAND_CODES, type BrandCode } from '@platform/types';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Campaign } from '../lib/campaign';
import { emblem, mockup } from '../lib/media';
import { BRAND_COPY } from '../lib/sections';
import { Words } from './motion';

const LOOKS = {
  RIDLORA: {
    background: 'radial-gradient(120% 90% at 30% 20%, #3a4440 0%, #151918 55%, #070808 100%)',
    cuts: [['PULLOVER_HOODIE', 'FOREST_GREEN'], ['ROUND_NECK', 'OFF_WHITE'], ['ZIP_HOODIE', 'NAVY_BLUE']],
  },
  MORVIKAFASHION: {
    background: 'radial-gradient(120% 90% at 70% 20%, #93566b 0%, #522737 55%, #240f17 100%)',
    cuts: [['ROUND_NECK', 'OFF_WHITE'], ['POLO', 'NAVY_BLUE'], ['PULLOVER_HOODIE', 'CHARCOAL_GREY']],
  },
} as const;

/** Full-bleed campaign panel. Uses your video or photo when present, otherwise a moving lookbook. */
function Panel({ brand, campaign, tick }: { brand: BrandCode; campaign: Campaign; tick: number }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const dx = useSpring(useTransform(x, [-0.5, 0.5], [24, -24]), { stiffness: 60, damping: 18 });
  const dy = useSpring(useTransform(y, [-0.5, 0.5], [16, -16]), { stiffness: 60, damping: 18 });
  const look = LOOKS[brand];
  const media = campaign.video || campaign.image;

  return (
    <section
      data-brand={brand}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - r.left) / r.width - 0.5);
        y.set((e.clientY - r.top) / r.height - 0.5);
      }}
      className="group relative flex min-h-[86svh] flex-1 flex-col overflow-hidden text-[#f6f2ec] transition-[flex-grow] duration-1000 ease-[var(--ease-editorial)] md:min-h-0 md:hover:grow-[1.45]"
      style={{ background: look.background }}
    >
      {/* The artwork takes whatever height the text below does not need. */}
      <div className={media ? 'absolute inset-0' : 'relative min-h-0 flex-1'}>
      {campaign.video ? (
        <video src={campaign.video} poster={campaign.image ?? undefined} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover" />
      ) : campaign.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={campaign.image} alt="" className="ken-burns absolute inset-0 h-full w-full object-cover" />
      ) : (
        <motion.div style={{ x: dx, y: dy }} className="absolute inset-0">
          {look.cuts.map(([garment, colour], i) => {
            const active = tick % look.cuts.length === i;
            return (
              <motion.div
                key={garment}
                className="absolute inset-x-0 top-6 mx-auto aspect-[4/5] h-[calc(100%-1.5rem)] max-w-[86%] overflow-hidden rounded-t-full shadow-2xl"
                initial={false}
                animate={{ opacity: active ? 1 : 0, scale: active ? 1 : 1.08 }}
                transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mockup(brand, garment, colour)} alt="" className="ken-burns h-full w-full object-cover" />
              </motion.div>
            );
          })}
        </motion.div>
      )}
      </div>
      {media && <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />}
      <div className="relative mt-auto px-7 pt-5 pb-7 md:px-12 md:pb-9">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={emblem(brand, true)} alt={`${BRANDS[brand].name} emblem`} className="mb-3 h-10 w-auto" />
        <p className="text-[11px] uppercase tracking-[0.35em] opacity-70">{BRANDS[brand].audience}</p>
        <h2 className="display mt-2 text-4xl break-words lg:text-5xl">{BRANDS[brand].name}</h2>
        <p className="mt-3 max-w-sm text-sm opacity-80">{BRAND_COPY[brand].intro}</p>
        <Link href={`/${BRANDS[brand].slug}`} className="mt-6 inline-flex h-12 items-center rounded-control border border-current px-8 text-xs uppercase tracking-[0.2em] transition-colors duration-500 hover:bg-[#f6f2ec] hover:text-black">
          Explore collection
        </Link>
      </div>
    </section>
  );
}

export function Hero({ campaigns }: { campaigns: Record<BrandCode, Campaign> }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setTick((t) => t + 1), 4200);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="relative">
      <h1 className="display px-4 py-5 text-center text-[8.5vw] text-balance !uppercase md:text-[3.4vw]"><Words text="Your style. Your identity." /></h1>
      <div className="flex flex-col md:h-[max(540px,calc(100svh-190px))] md:flex-row">
        {BRAND_CODES.map((brand) => <Panel key={brand} brand={brand} campaign={campaigns[brand]} tick={tick} />)}
      </div>
    </div>
  );
}
