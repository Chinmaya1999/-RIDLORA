'use client';

import { type Layer, exportPixelSize, fitsPrintArea } from '@platform/design-engine';

export const FONTS = ['Arial', 'Georgia', 'Impact', 'Courier New', 'Trebuchet MS', 'Times New Roman', 'Verdana', 'Brush Script MT'];
export const uid = () => Math.random().toString(36).slice(2, 10);
type TextLayer = Extract<Layer, { type: 'text' }>;
export interface Area { widthMm: number; heightMm: number }

/** Text boxes are sized from the real glyph widths. */
export function measureText(layer: TextLayer): TextLayer {
  const context = document.createElement('canvas').getContext('2d')!;
  context.font = `100px "${layer.fontFamily}"`;
  const widthMm = Math.max(5, (context.measureText(layer.text || ' ').width / 100) * layer.fontSizeMm);
  const heightMm = layer.fontSizeMm * 1.25;
  // Keep the centre where it was.
  return { ...layer, xMm: layer.xMm + (layer.widthMm - widthMm) / 2, yMm: layer.yMm + (layer.heightMm - heightMm) / 2, widthMm, heightMm };
}

/** Shrinks and shifts a layer until its rotated bounds sit inside the print area. */
export function clamp<T extends Layer>(layer: T, area: Area): T {
  const rad = (layer.rotationDeg * Math.PI) / 180;
  const c = Math.abs(Math.cos(rad));
  const s = Math.abs(Math.sin(rad));
  const boxW = layer.widthMm * c + layer.heightMm * s;
  const boxH = layer.widthMm * s + layer.heightMm * c;
  const k = Math.min(1, (area.widthMm - 0.2) / boxW, (area.heightMm - 0.2) / boxH);
  const widthMm = layer.widthMm * k;
  const heightMm = layer.heightMm * k;
  const halfW = (boxW * k) / 2;
  const halfH = (boxH * k) / 2;
  const cx = Math.min(area.widthMm - halfW - 0.05, Math.max(halfW + 0.05, layer.xMm + layer.widthMm / 2));
  const cy = Math.min(area.heightMm - halfH - 0.05, Math.max(halfH + 0.05, layer.yMm + layer.heightMm / 2));
  const next = { ...layer, widthMm, heightMm, xMm: cx - widthMm / 2, yMm: cy - heightMm / 2 };
  if (next.type === 'text' && k < 1) (next as TextLayer).fontSizeMm = (layer as TextLayer).fontSizeMm * k;
  return fitsPrintArea(next, area) ? next : layer;
}

/** One drawing routine for both the on-screen preview and the print file, so they cannot differ. */
export function drawLayers(context: CanvasRenderingContext2D, layers: Layer[], pxPerMm: number, images: Map<string, HTMLImageElement>) {
  for (const layer of layers) {
    context.save();
    context.globalAlpha = layer.opacity;
    context.translate((layer.xMm + layer.widthMm / 2) * pxPerMm, (layer.yMm + layer.heightMm / 2) * pxPerMm);
    context.rotate((layer.rotationDeg * Math.PI) / 180);
    const w = layer.widthMm * pxPerMm;
    const h = layer.heightMm * pxPerMm;
    if (layer.type === 'image') {
      const image = images.get(layer.assetId);
      if (image) context.drawImage(image, -w / 2, -h / 2, w, h);
    } else {
      context.font = `${layer.fontSizeMm * pxPerMm}px "${layer.fontFamily}"`;
      context.fillStyle = layer.fill;
      context.textBaseline = 'middle';
      context.textAlign = layer.align;
      context.fillText(layer.text, layer.align === 'left' ? -w / 2 : layer.align === 'right' ? w / 2 : 0, 0, w);
    }
    context.restore();
  }
}

export const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('That image could not be read'));
    image.src = src;
  });

export const toBlob = (canvas: HTMLCanvasElement, type = 'image/png', quality?: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed'))), type, quality));

const LIMIT = 11 * 1024 * 1024;

/** SVG is rasterised in the browser, so no vector markup ever reaches the server. */
export async function prepareUpload(file: File): Promise<Blob> {
  if (!['image/png', 'image/jpeg', 'image/svg+xml'].includes(file.type)) throw new Error('Use a PNG, JPG or SVG file');
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const svg = file.type === 'image/svg+xml';
    const longest = Math.max(image.naturalWidth, image.naturalHeight) || 1000;
    if (!svg && file.size <= LIMIT && longest <= 8000) return file;
    for (let target = svg ? 3000 : 4000; target >= 1000; target = Math.round(target * 0.75)) {
      const k = target / longest;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round((image.naturalWidth || 1000) * k);
      canvas.height = Math.round((image.naturalHeight || 1000) * k);
      canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await toBlob(canvas);
      if (blob.size <= LIMIT) return blob;
    }
    throw new Error('That image is too large');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Print-ready transparent PNG at 300 DPI, stepping down only if the file would exceed the upload limit. */
export async function printFile(layers: Layer[], area: Area, images: Map<string, HTMLImageElement>): Promise<Blob> {
  for (const dpi of [300, 240, 200, 150]) {
    const size = exportPixelSize(area, dpi);
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    drawLayers(canvas.getContext('2d')!, layers, size.width / area.widthMm, images);
    const blob = await toBlob(canvas);
    if (blob.size <= LIMIT) return blob;
  }
  throw new Error('This design is too detailed to export; use a smaller image');
}
