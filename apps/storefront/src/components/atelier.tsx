import type { BrandCode, ColourCode, GarmentType } from '@platform/types';
import type { ReactNode } from 'react';
import { cutout } from '../lib/media';

/* Shared pieces of the atelier look: brand backdrops, hangers and woven labels. */

export const WORLD: Record<BrandCode, { word: string; background: string; font: string; thread: string }> = {
  RIDLORA: { word: 'RIDLORA', background: 'radial-gradient(90% 75% at 50% 55%, #3d5a4e 0%, #17261f 48%, #08100d 100%)', font: 'var(--font-ridlora-display)', thread: '#a9c4b6' },
  MORVIKAFASHION: { word: 'MORVIKA', background: 'radial-gradient(90% 75% at 50% 55%, #8f4a63 0%, #451d2e 48%, #1c0a12 100%)', font: 'var(--font-morvika-display)', thread: '#f1c4b8' },
};

/** Turtle side: tide rings and shell plates. Peacock side: a fan of plumes. */
export function Pattern({ brand, opacity = 0.16, ink }: { brand: BrandCode; opacity?: number; ink?: string }) {
  return (
    <svg viewBox="-500 -500 1000 1000" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 h-full w-full" fill="none" stroke={ink ?? WORLD[brand].thread} aria-hidden>
      <g className="slow-turn" opacity={opacity} strokeDasharray="7 9">
        {brand === 'RIDLORA'
          ? [170, 250, 340, 440, 560].map((r, i) => (
              <polygon key={r} points={Array.from({ length: 6 }, (_, k) => `${(r * Math.cos((k * Math.PI) / 3 + i * 0.16)).toFixed(1)},${(r * Math.sin((k * Math.PI) / 3 + i * 0.16)).toFixed(1)}`).join(' ')} />
            ))
          : Array.from({ length: 18 }, (_, k) => (
              <g key={k} transform={`rotate(${k * 20})`}>
                <path d="M0 0C60 -150 70 -330 0 -470C-70 -330 -60 -150 0 0" />
                <ellipse cx="0" cy="-390" rx="18" ry="30" />
              </g>
            ))}
      </g>
    </svg>
  );
}

/** A garment on a wooden hanger. With `turn`, hovering shows its back. */
export function Hanging({ brand, garment, colour, alt, view = 'front', turn, className = '' }: { brand: BrandCode; garment: GarmentType; colour: ColourCode; alt: string; view?: 'front' | 'back'; turn?: boolean; className?: string }) {
  const cloth = 'absolute inset-0 h-full w-full drop-shadow-[0_18px_20px_rgba(35,22,10,0.3)]';
  return (
    <div className={`relative aspect-[4/5] ${className}`}>
      <svg viewBox="0 0 800 1000" className="absolute inset-0 h-full w-full" fill="none" aria-hidden>
        <path d="M400 170V96c0-18 34-22 34-48a34 34 0 10-68 0" stroke="#77716a" strokeWidth="7" strokeLinecap="round" />
        <path d="M250 250C300 215 360 185 400 168c40 17 100 47 150 82" stroke="#9a6b3f" strokeWidth="22" strokeLinecap="round" />
      </svg>
      <div className={turn ? 'turner absolute inset-0' : 'absolute inset-0'}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cutout(brand, garment, colour, view)} alt={alt} loading="lazy" draggable={false} className={`${cloth} ${turn ? 'turn-front' : ''}`} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {turn && <img src={cutout(brand, garment, colour, 'back')} alt="" loading="lazy" draggable={false} className={`${cloth} turn-back`} />}
      </div>
    </div>
  );
}

/** Page title as a woven label stitched onto the page. */
export function PageLabel({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <header className="mb-10 text-center">
      <div className="woven inline-block max-w-full px-8 py-5 md:px-14 md:py-7">
        {note && <p className="mb-2 text-[10px] tracking-[0.35em] uppercase opacity-65">{note}</p>}
        <h1 className="display text-3xl text-balance !uppercase md:text-5xl">{title}</h1>
      </div>
      {children}
    </header>
  );
}
