import { z } from 'zod';

/** Editable design format. All geometry is in millimetres relative to the print area's top-left corner,
 *  so the same document drives the on-screen mockup and the separate production export. */
const baseLayer = z.object({
  id: z.string().min(1),
  xMm: z.number(),
  yMm: z.number(),
  widthMm: z.number().positive(),
  heightMm: z.number().positive(),
  rotationDeg: z.number().min(-360).max(360).default(0),
  opacity: z.number().min(0).max(1).default(1),
});

export const layerSchema = z.discriminatedUnion('type', [
  baseLayer.extend({
    type: z.literal('image'),
    assetId: z.string().min(1),
    pixelWidth: z.number().int().positive(),
    pixelHeight: z.number().int().positive(),
  }),
  baseLayer.extend({
    type: z.literal('text'),
    text: z.string().min(1).max(200),
    fontFamily: z.string().min(1),
    fontSizeMm: z.number().positive(),
    fill: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    align: z.enum(['left', 'center', 'right']),
  }),
]);
export type Layer = z.infer<typeof layerSchema>;

export const designDocumentSchema = z.object({
  version: z.literal(1),
  surfaces: z.array(z.object({ placement: z.string().min(1), layers: z.array(layerSchema).max(30) })).max(7),
});
export type DesignDocument = z.infer<typeof designDocumentSchema>;

export interface Rect {
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotationDeg: number;
}

/** True when the layer's rotated bounding box lies wholly inside the printable area. */
export function fitsPrintArea(layer: Rect, area: { widthMm: number; heightMm: number }): boolean {
  const rad = (layer.rotationDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const halfW = (layer.widthMm * cos + layer.heightMm * sin) / 2;
  const halfH = (layer.widthMm * sin + layer.heightMm * cos) / 2;
  // xMm/yMm locate the unrotated box; rotation is about its centre.
  const cx = layer.xMm + layer.widthMm / 2;
  const cy = layer.yMm + layer.heightMm / 2;
  const tolerance = 1e-6;
  return (
    cx - halfW >= -tolerance && cy - halfH >= -tolerance &&
    cx + halfW <= area.widthMm + tolerance && cy + halfH <= area.heightMm + tolerance
  );
}

const MM_PER_INCH = 25.4;

/** Resolution the artwork will actually print at, limited by its weaker axis. */
export function effectiveDpi(pixels: { width: number; height: number }, print: { widthMm: number; heightMm: number }): number {
  return Math.min(pixels.width / (print.widthMm / MM_PER_INCH), pixels.height / (print.heightMm / MM_PER_INCH));
}

export type PrintQuality = 'good' | 'warning' | 'too-low';

/** Default thresholds; confirm them with the print supplier. */
export function printQuality(dpi: number): PrintQuality {
  if (dpi >= 200) return 'good';
  return dpi >= 120 ? 'warning' : 'too-low';
}

export function exportPixelSize(area: { widthMm: number; heightMm: number }, dpi = 300) {
  return {
    width: Math.round((area.widthMm / MM_PER_INCH) * dpi),
    height: Math.round((area.heightMm / MM_PER_INCH) * dpi),
  };
}
