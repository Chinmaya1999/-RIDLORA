import { BRANDS, GARMENTS } from '@platform/shared';
import { BRAND_CODES, GARMENT_TYPES, type BrandCode, type GarmentType } from '@platform/types';

export function brandForSection(section: string): BrandCode | undefined {
  return BRAND_CODES.find((code) => BRANDS[code].slug === section);
}

export function garmentForSlug(slug: string): GarmentType | undefined {
  return GARMENT_TYPES.find((type) => GARMENTS[type].slug === slug);
}

export const BRAND_COPY: Record<BrandCode, { headline: string; intro: string; story: string }> = {
  RIDLORA: {
    headline: 'Built on restraint',
    intro: "Premium men's casualwear with a contemporary streetwear edge.",
    story: 'RIDLORA is made for a pared-back wardrobe: T-shirts, polos and hoodies in five considered colours that work with one another.',
  },
  MORVIKAFASHION: {
    headline: 'Quietly expressive',
    intro: "Premium women's casualwear, minimal and elegant.",
    story: 'MORVIKAFASHION brings an elegant line to everyday pieces: T-shirts, polos and hoodies in five colours chosen to layer.',
  },
};
