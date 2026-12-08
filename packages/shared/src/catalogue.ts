import type { BrandCode, ColourCode, GarmentType } from '@platform/types';

/** The only garment colours either brand sells. */
export const GARMENT_COLOURS: Record<ColourCode, { name: string; hex: string; slug: string }> = {
  JET_BLACK: { name: 'Jet Black', hex: '#111111', slug: 'jet-black' },
  OFF_WHITE: { name: 'Off White', hex: '#F0EDE5', slug: 'off-white' },
  CHARCOAL_GREY: { name: 'Charcoal Grey', hex: '#777B7D', slug: 'charcoal-grey' },
  FOREST_GREEN: { name: 'Forest Green', hex: '#263C32', slug: 'forest-green' },
  NAVY_BLUE: { name: 'Navy Blue', hex: '#243A59', slug: 'navy-blue' },
};

export const BRANDS: Record<BrandCode, { name: string; slug: 'men' | 'women'; audience: string; tagline: string }> = {
  RIDLORA: { name: 'RIDLORA', slug: 'men', audience: "Men's Collection", tagline: 'Modern. Minimal. Timeless.' },
  MORVIKAFASHION: {
    name: 'MORVIKAFASHION', slug: 'women', audience: "Women's Collection", tagline: 'Feminine. Elegant. Contemporary.',
  },
};

export const GARMENTS: Record<GarmentType, { name: string; slug: string }> = {
  ROUND_NECK: { name: 'Round-neck T-shirts', slug: 'round-neck' },
  POLO: { name: 'Polo T-shirts', slug: 'polo' },
  PULLOVER_HOODIE: { name: 'Pullover Hoodies', slug: 'pullover-hoodies' },
  ZIP_HOODIE: { name: 'Zip-up Hoodies', slug: 'zip-hoodies' },
};

function luminance(hex: string): number {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match?.[1]) throw new Error(`Invalid hex colour: ${hex}`);
  const value = parseInt(match[1], 16);
  const [r, g, b] = [16, 8, 0].map((shift) => {
    const c = ((value >> shift) & 0xff) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

/** Which single-colour embroidery thread reads best on a garment. */
export function embroideryThreadFor(colour: ColourCode): '#F0EDE5' | '#111111' {
  const { hex } = GARMENT_COLOURS[colour];
  return contrastRatio(hex, '#F0EDE5') >= contrastRatio(hex, '#111111') ? '#F0EDE5' : '#111111';
}
