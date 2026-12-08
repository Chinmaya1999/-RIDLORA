import { GARMENTS, GARMENT_COLOURS } from '@platform/shared';
import type { BrandCode, ColourCode, GarmentType } from '@platform/types';

export const VIEWS = ['front', 'back', 'detail'] as const;
export type View = (typeof VIEWS)[number];

/** Computer-rendered mockups from scripts/render-mockups.mjs. */
export const mockup = (brand: BrandCode, garment: GarmentType, colour: ColourCode, view: View = 'front') =>
  `/products/${brand.toLowerCase()}/${GARMENTS[garment].slug}/${GARMENT_COLOURS[colour].slug}-${view}.webp`;

export const emblem = (brand: BrandCode, onDark = false) =>
  `/brand/${brand.toLowerCase()}${onDark && brand === 'MORVIKAFASHION' ? '-ivory' : ''}.png`;

/** The garment alone, on a transparent background. */
export const cutout = (brand: BrandCode, garment: GarmentType, colour: ColourCode, view: 'front' | 'back' = 'front') =>
  `/products/${brand.toLowerCase()}/${GARMENTS[garment].slug}/${GARMENT_COLOURS[colour].slug}-cut${view === 'back' ? '-back' : ''}.webp`;
