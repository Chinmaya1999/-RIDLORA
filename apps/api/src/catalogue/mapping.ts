import { COLOUR_CODES, SIZE_CODES, type ProductCard, type ProductDetail } from '@platform/types';
import { z } from 'zod';

export const listQuerySchema = z.object({
  brand: z.enum(['men', 'women']).optional(),
  category: z.string().regex(/^[a-z-]{1,40}$/).optional(),
  colour: z.enum(COLOUR_CODES).optional(),
  featured: z.literal('true').optional(),
  sort: z.enum(['newest', 'best', 'price-asc', 'price-desc']).default('newest'),
  limit: z.coerce.number().int().min(1).max(60).default(48),
});
export type ListQuery = z.infer<typeof listQuerySchema>;

export interface ProductRecord {
  id: string;
  customisable: boolean;
  slug: string;
  name: string;
  basePrice: number;
  salePrice: number | null;
  isSample: boolean;
  description: string;
  fabricDetails: string | null;
  careDetails: string | null;
  brand: { code: ProductCard['brand'] };
  category: { slug: string; garmentType: ProductCard['garmentType'] };
  images?: { storageKey: string; altText: string; isConcept: boolean | null; colour: { code: ProductCard['colours'][number] } | null }[];
  variants: {
    colour: { code: ProductCard['colours'][number] };
    size: { code: ProductDetail['variants'][number]['size'] };
    sku: { inventory: { onHand: number; reserved: number } | null } | null;
  }[];
}

export function toCard(product: ProductRecord): ProductCard {
  const onSale = product.salePrice !== null && product.salePrice < product.basePrice;
  const colours = new Set(product.variants.map((v) => v.colour.code));
  return {
    slug: product.slug,
    name: product.name,
    brand: product.brand.code,
    garmentType: product.category.garmentType,
    categorySlug: product.category.slug,
    price: onSale ? product.salePrice! : product.basePrice,
    compareAtPrice: onSale ? product.basePrice : null,
    colours: COLOUR_CODES.filter((c) => colours.has(c)),
    isSample: product.isSample,
    photos: (product.images ?? []).map((i) => ({ url: `/api/v1/media/${i.storageKey}`, colour: i.colour?.code ?? null, alt: i.altText, concept: !!i.isConcept })),
  };
}

/** Exposes availability only, never stock counts. */
export function toDetail(product: ProductRecord): ProductDetail {
  const variants = product.variants.map((v) => {
    const stock = v.sku?.inventory;
    return { colour: v.colour.code, size: v.size.code, inStock: !!stock && stock.onHand - stock.reserved > 0 };
  });
  variants.sort((a, b) => SIZE_CODES.indexOf(a.size) - SIZE_CODES.indexOf(b.size));
  return {
    ...toCard(product),
    id: product.id,
    customisable: product.customisable,
    description: product.description,
    fabricDetails: product.fabricDetails,
    careDetails: product.careDetails,
    variants,
  };
}
