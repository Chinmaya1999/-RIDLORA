import { describe, expect, it } from 'vitest';
import { COLOUR_CODES } from '@platform/types';
import {
  GARMENT_COLOURS, ROLE_PERMISSIONS, canTransition, contrastRatio, embroideryThreadFor, formatINR, lineTotal,
} from '../src';

describe('garment colours', () => {
  it('are exactly the five official colours', () => {
    expect(COLOUR_CODES.map((c) => GARMENT_COLOURS[c].hex)).toEqual(['#111111', '#F0EDE5', '#777B7D', '#263C32', '#243A59']);
  });

  it('always get a legible embroidery thread', () => {
    for (const code of COLOUR_CODES) {
      expect(contrastRatio(GARMENT_COLOURS[code].hex, embroideryThreadFor(code))).toBeGreaterThan(3);
    }
    expect(embroideryThreadFor('JET_BLACK')).toBe('#F0EDE5');
    expect(embroideryThreadFor('OFF_WHITE')).toBe('#111111');
  });
});

describe('money', () => {
  it('multiplies in paise and formats as rupees', () => {
    expect(lineTotal(99900, 3)).toBe(299700);
    expect(formatINR(299700)).toBe('₹2,997.00');
  });

  it('rejects fractional or negative amounts', () => {
    expect(() => lineTotal(999.5, 1)).toThrow(RangeError);
    expect(() => lineTotal(-1, 1)).toThrow(RangeError);
    expect(() => lineTotal(100, 0)).toThrow(RangeError);
  });
});

describe('order workflow', () => {
  it('forces custom orders through artwork review', () => {
    expect(canTransition('PAYMENT_CONFIRMED', 'PRODUCTION', { hasCustomItems: true })).toBe(false);
    expect(canTransition('PAYMENT_CONFIRMED', 'ARTWORK_REVIEW', { hasCustomItems: true })).toBe(true);
    expect(canTransition('PAYMENT_CONFIRMED', 'PACKED', { hasCustomItems: false })).toBe(true);
  });

  it('never skips payment or reopens a refund', () => {
    expect(canTransition('PENDING_PAYMENT', 'SHIPPED', { hasCustomItems: false })).toBe(false);
    expect(canTransition('REFUNDED', 'PENDING_PAYMENT', { hasCustomItems: false })).toBe(false);
  });
});

describe('roles', () => {
  it('keeps refunds and staff control away from unrelated roles', () => {
    expect(ROLE_PERMISSIONS.MARKETING_MANAGER).not.toContain('refunds:write');
    expect(ROLE_PERMISSIONS.ORDER_MANAGER).not.toContain('staff:manage');
    expect(ROLE_PERMISSIONS.CUSTOMER).toHaveLength(0);
  });
});
