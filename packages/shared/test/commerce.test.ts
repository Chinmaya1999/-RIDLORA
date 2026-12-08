import { describe, expect, it } from 'vitest';
import { GARMENT_TYPES } from '@platform/types';
import { couponDiscount, gstRateBps, includedTax, printZones, shippingFor } from '../src';

describe('totals', () => {
  it('applies free shipping at the threshold', () => {
    expect(shippingFor(199899)).toBe(9900);
    expect(shippingFor(199900)).toBe(0);
  });
  it('extracts GST from inclusive prices', () => {
    expect(gstRateBps(250000)).toBe(500);
    expect(gstRateBps(250001)).toBe(1800);
    expect(includedTax(105000, 500)).toBe(5000);
  });
  it('never discounts below zero or above the cap', () => {
    const base = { minSubtotal: 0, maxDiscount: null };
    expect(couponDiscount({ ...base, type: 'FIXED', value: 50000 }, 20000)).toBe(20000);
    expect(couponDiscount({ ...base, type: 'PERCENT', value: 1000, maxDiscount: 5000 }, 100000)).toBe(5000);
    expect(couponDiscount({ ...base, type: 'PERCENT', value: 1000, minSubtotal: 200000 }, 100000)).toBe(0);
  });
  it('keeps every print zone on the mockup and off the emblem side', () => {
    for (const garment of GARMENT_TYPES) {
      for (const z of printZones(garment)) {
        const height = (z.w * 1000 * (z.heightMm / z.widthMm)) / 1250;
        expect(z.y + height).toBeLessThan(1);
        expect(z.placement).not.toBe('LEFT_CHEST');
      }
    }
  });
});
