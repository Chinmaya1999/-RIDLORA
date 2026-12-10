import { GARMENTS, GARMENT_COLOURS } from '@platform/shared';
import type { BrandCode, ColourCode, GarmentType, ProductCard } from '@platform/types';

export const VIEWS = ['front', 'back', 'detail'] as const;
export type View = (typeof VIEWS)[number];

/** Computer-rendered mockups from scripts/render-mockups.mjs. */
export const mockup = (brand: BrandCode, garment: GarmentType, colour: ColourCode, view: View = 'front') =>
  `/products/${brand.toLowerCase()}/${GARMENTS[garment].slug}/${GARMENT_COLOURS[colour].slug}-${view}.webp`;

/** Bump when the logo files change, so browsers do not keep showing the cached old ones. */
const EMBLEM_VERSION = 2;

export const emblem = (brand: BrandCode, onDark = false) =>
  `/brand/${brand.toLowerCase()}${onDark && brand === 'MORVIKAFASHION' ? '-ivory' : ''}.png?v=${EMBLEM_VERSION}`;

/** The garment alone, on a transparent background. */
export const cutout = (brand: BrandCode, garment: GarmentType, colour: ColourCode, view: 'front' | 'back' = 'front') =>
  `/products/${brand.toLowerCase()}/${GARMENTS[garment].slug}/${GARMENT_COLOURS[colour].slug}-cut${view === 'back' ? '-back' : ''}.webp`;

/** Uploaded photos for a colour, plus any not tied to a colour. */
export const photosFor = (product: Pick<ProductCard, 'photos'>, colour: ColourCode) => {
  const own = product.photos.filter((p) => p.colour === colour);
  return own.length ? own : product.photos.filter((p) => p.colour === null);
};

/** The colour to open with: the first one that has been photographed. */
export const leadColour = (product: Pick<ProductCard, 'photos' | 'colours'>): ColourCode =>
  product.photos.find((p) => p.colour && product.colours.includes(p.colour))?.colour ?? product.colours[0] ?? 'JET_BLACK';
