import { describe, expect, it } from 'vitest';
import { newPhotosSchema } from '../src/admin/product-photos';

const photo = (letter: string) => ({ key: letter.repeat(32), colour: null });

describe('product photos', () => {
  it('requires at least two different photos', () => {
    expect(newPhotosSchema.safeParse([photo('a')]).success).toBe(false);
    expect(newPhotosSchema.safeParse([photo('a'), photo('a')]).success).toBe(false);
    expect(newPhotosSchema.safeParse([photo('a'), photo('b')]).success).toBe(true);
  });

  it('rejects unknown colours and malformed keys', () => {
    expect(newPhotosSchema.safeParse([photo('a'), { ...photo('b'), colour: 'RED' }]).success).toBe(false);
    expect(newPhotosSchema.safeParse([photo('a'), { key: '../etc', colour: null }]).success).toBe(false);
  });
});
