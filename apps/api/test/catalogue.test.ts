import { describe, expect, it } from 'vitest';
import { listQuerySchema, toCard, toDetail, type ProductRecord } from '../src/catalogue/mapping';

const variant = (colour: 'NAVY_BLUE' | 'JET_BLACK', size: 'S' | 'M', onHand: number, reserved = 0) => ({
  colour: { code: colour }, size: { code: size }, sku: { inventory: { onHand, reserved } },
});

const product: ProductRecord = {
  id: 'a', customisable: true,
  slug: 'tee', name: 'Tee', basePrice: 129900, salePrice: 99900, isSample: true,
  description: 'd', fabricDetails: null, careDetails: null,
  brand: { code: 'RIDLORA' }, category: { slug: 'round-neck', garmentType: 'ROUND_NECK' },
  variants: [variant('NAVY_BLUE', 'M', 3), variant('JET_BLACK', 'S', 2, 2)],
};

describe('catalogue mapping', () => {
  it('uses the sale price only when it is lower', () => {
    expect(toCard(product)).toMatchObject({ price: 99900, compareAtPrice: 129900 });
    expect(toCard({ ...product, salePrice: 150000 })).toMatchObject({ price: 129900, compareAtPrice: null });
  });

  it('orders colours and sizes consistently and treats fully reserved stock as unavailable', () => {
    const detail = toDetail(product);
    expect(detail.colours).toEqual(['JET_BLACK', 'NAVY_BLUE']);
    expect(detail.variants).toEqual([
      { colour: 'JET_BLACK', size: 'S', inStock: false },
      { colour: 'NAVY_BLUE', size: 'M', inStock: true },
    ]);
    expect(JSON.stringify(detail)).not.toContain('onHand');
  });

  it('rejects colours outside the five and unbounded limits', () => {
    expect(listQuerySchema.safeParse({ colour: 'RED' }).success).toBe(false);
    expect(listQuerySchema.safeParse({ limit: '5000' }).success).toBe(false);
    expect(listQuerySchema.parse({}).sort).toBe('newest');
  });
});
