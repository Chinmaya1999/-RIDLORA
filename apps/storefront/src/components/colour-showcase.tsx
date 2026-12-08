'use client';

import { GARMENT_COLOURS, GARMENTS } from '@platform/shared';
import { COLOUR_CODES, GARMENT_TYPES, type ColourCode, type GarmentType } from '@platform/types';
import { buttonStyles } from '@platform/ui';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import { useState } from 'react';
import { Hanging } from './atelier';

export function ColourShowcase() {
  const [colour, setColour] = useState<ColourCode>('FOREST_GREEN');
  const [garment, setGarment] = useState<GarmentType>('PULLOVER_HOODIE');
  return (
    <section className="cutting-mat px-5 py-24 md:px-8">
      <div className="mx-auto grid max-w-[1300px] items-center gap-12 md:grid-cols-2">
        <div className="card-cloth stitched relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden text-[#3a342b] shadow-2xl">
          <AnimatePresence initial={false}>
            <motion.div key={garment + colour} initial={{ opacity: 0, rotate: 6 }} animate={{ opacity: 1, rotate: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }} style={{ transformOrigin: '50% 0%' }} className="absolute inset-0 p-4">
              <Hanging brand="RIDLORA" garment={garment} colour={colour} alt={`${GARMENTS[garment].name} in ${GARMENT_COLOURS[colour].name}`} />
            </motion.div>
          </AnimatePresence>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-[0.35em] opacity-60">Design Studio</p>
          <h2 className="display mt-3 text-4xl !uppercase md:text-6xl">Make it yours</h2>
          <p className="mt-5 max-w-md opacity-75">Upload artwork, set your name or number, and place it on any piece. See it live before you order.</p>
          <div className="mt-8 flex flex-wrap gap-2">
            {GARMENT_TYPES.map((g) => (
              <button key={g} type="button" aria-pressed={g === garment} onClick={() => setGarment(g)} className="border border-white/25 px-4 py-2 text-xs uppercase tracking-widest aria-pressed:bg-[#f0ede5] aria-pressed:text-black">{GARMENTS[g].name}</button>
            ))}
          </div>
          <div className="mt-6 flex gap-4">
            {COLOUR_CODES.map((c) => (
              <button key={c} type="button" aria-pressed={c === colour} aria-label={GARMENT_COLOURS[c].name} onClick={() => setColour(c)} className="spool size-11 rounded-full ring-1 ring-white/50 transition-transform aria-pressed:scale-125 aria-pressed:ring-2 aria-pressed:ring-white" style={{ backgroundColor: GARMENT_COLOURS[c].hex }} />
            ))}
          </div>
          <p className="mt-3 text-sm opacity-70">{GARMENT_COLOURS[colour].name}</p>
          <Link href="/design" className={`${buttonStyles({ size: 'lg' })} mt-8 !bg-[#f0ede5] !text-black`}>Start designing</Link>
        </div>
      </div>
    </section>
  );
}
