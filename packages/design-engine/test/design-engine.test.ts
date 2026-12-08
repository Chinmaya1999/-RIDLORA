import { describe, expect, it } from 'vitest';
import { designDocumentSchema, effectiveDpi, exportPixelSize, fitsPrintArea, printQuality } from '../src';

const area = { widthMm: 300, heightMm: 400 };

describe('print boundaries', () => {
  it('accepts artwork exactly filling the area', () => {
    expect(fitsPrintArea({ xMm: 0, yMm: 0, widthMm: 300, heightMm: 400, rotationDeg: 0 }, area)).toBe(true);
  });

  it('rejects overflow, including overflow caused only by rotation', () => {
    expect(fitsPrintArea({ xMm: 250, yMm: 0, widthMm: 100, heightMm: 100, rotationDeg: 0 }, area)).toBe(false);
    expect(fitsPrintArea({ xMm: 0, yMm: 0, widthMm: 100, heightMm: 100, rotationDeg: 45 }, area)).toBe(false);
    expect(fitsPrintArea({ xMm: 100, yMm: 100, widthMm: 100, heightMm: 100, rotationDeg: 45 }, area)).toBe(true);
  });
});

describe('print resolution', () => {
  it('grades by the weaker axis', () => {
    const dpi = effectiveDpi({ width: 3000, height: 600 }, { widthMm: 254, heightMm: 254 });
    expect(dpi).toBeCloseTo(60);
    expect(printQuality(dpi)).toBe('too-low');
    expect(printQuality(300)).toBe('good');
  });

  it('sizes a 300 DPI export from physical dimensions', () => {
    expect(exportPixelSize({ widthMm: 254, heightMm: 254 })).toEqual({ width: 3000, height: 3000 });
  });
});

describe('design document', () => {
  it('rejects unknown layer types and non-hex text colour', () => {
    const doc = (layer: object) => ({ version: 1, surfaces: [{ placement: 'FRONT_CENTRE', layers: [layer] }] });
    const text = { id: 'a', type: 'text', xMm: 0, yMm: 0, widthMm: 10, heightMm: 5, text: 'Hi', fontFamily: 'Jost', fontSizeMm: 5, align: 'left' };
    expect(designDocumentSchema.safeParse(doc({ ...text, fill: '#111111' })).success).toBe(true);
    expect(designDocumentSchema.safeParse(doc({ ...text, fill: 'url(x)' })).success).toBe(false);
    expect(designDocumentSchema.safeParse(doc({ ...text, type: 'script' })).success).toBe(false);
  });
});
