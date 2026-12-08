import { BRANDS, GARMENTS, GARMENT_COLOURS } from '@platform/shared';
import type { BrandCode, ColourCode, GarmentType } from '@platform/types';
import Image from 'next/image';

export const VIEWS = ['front', 'back', 'detail'] as const;
export type View = (typeof VIEWS)[number];

interface Props {
  brand: BrandCode;
  garment: GarmentType;
  colour: ColourCode;
  view?: View;
  sizes: string;
  className?: string;
  priority?: boolean;
}

/** Computer-rendered mockup from scripts/render-mockups.mjs. Not a photograph. */
export function GarmentImage({ brand, garment, colour, view = 'front', sizes, className, priority }: Props) {
  return (
    <Image
      src={`/products/${brand.toLowerCase()}/${GARMENTS[garment].slug}/${GARMENT_COLOURS[colour].slug}-${view}.webp`}
      alt={`${BRANDS[brand].name} ${GARMENTS[garment].name} in ${GARMENT_COLOURS[colour].name}, ${view === 'detail' ? 'logo close-up' : `${view} view`}`}
      width={view === 'detail' ? 800 : 1000}
      height={view === 'detail' ? 1000 : 1250}
      sizes={sizes}
      priority={priority}
      className={className}
    />
  );
}
