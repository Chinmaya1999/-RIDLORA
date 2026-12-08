import type { GarmentType, Placement } from '@platform/types';
import type { Paise } from './money';

/** Commercial defaults. Confirm shipping with the business and GST with your accountant. */
export const SHIPPING = { fee: 9900, freeFrom: 199900 } as const;
export const GST = { lowRateBps: 500, highRateBps: 1800, threshold: 250000 } as const;
export const CUSTOM_PRINT_SURCHARGE = 19900;
export const MAX_QUANTITY = 10;

export const shippingFor = (goods: Paise): Paise => (goods === 0 || goods >= SHIPPING.freeFrom ? 0 : SHIPPING.fee);
export const gstRateBps = (unitPrice: Paise): number => (unitPrice <= GST.threshold ? GST.lowRateBps : GST.highRateBps);
/** Prices include GST; this is the tax portion already inside a gross amount. */
export const includedTax = (gross: Paise, rateBps: number): Paise => Math.round((gross * rateBps) / (10000 + rateBps));

export function couponDiscount(
  coupon: { type: 'PERCENT' | 'FIXED' | 'FREE_SHIPPING'; value: number; maxDiscount: number | null; minSubtotal: number },
  subtotal: Paise,
): Paise {
  if (subtotal < coupon.minSubtotal || coupon.type === 'FREE_SHIPPING') return 0;
  const raw = coupon.type === 'PERCENT' ? Math.round((subtotal * coupon.value) / 10000) : coupon.value;
  return Math.max(0, Math.min(raw, coupon.maxDiscount ?? raw, subtotal));
}

export interface PrintZone {
  placement: Placement;
  label: string;
  view: 'front' | 'back';
  widthMm: number;
  heightMm: number;
  /** Position on the 1000×1250 mockup, as fractions. */
  x: number;
  y: number;
  w: number;
}

const zone = (placement: Placement, label: string, view: 'front' | 'back', widthMm: number, heightMm: number, x: number, y: number, w: number): PrintZone => ({
  placement, label, view, widthMm, heightMm, x: x / 1000, y: y / 1250, w: w / 1000,
});

/** Provisional sizes: confirm with the print supplier. Left chest is reserved for the brand emblem. */
export function printZones(garment: GarmentType): PrintZone[] {
  const hoodie = garment === 'PULLOVER_HOODIE' || garment === 'ZIP_HOODIE';
  const zones = [
    zone('RIGHT_CHEST', 'Right chest', 'front', 90, 90, 360, hoodie ? 470 : 425, 100),
    zone('BACK_CENTRE', 'Back centre', 'back', 280, 340, 360, hoodie ? 530 : 400, 280),
    zone('UPPER_BACK', 'Upper back', 'back', 280, 100, 360, hoodie ? 510 : 320, 280),
  ];
  if (garment === 'ROUND_NECK') zones.unshift(zone('FRONT_CENTRE', 'Front centre', 'front', 250, 330, 380, 540, 240));
  if (garment === 'POLO') zones.unshift(zone('FRONT_CENTRE', 'Front centre', 'front', 250, 290, 380, 590, 240));
  if (garment === 'PULLOVER_HOODIE') zones.unshift(zone('FRONT_CENTRE', 'Front centre', 'front', 260, 200, 380, 600, 240));
  return zones;
}

export interface ReadyDesign {
  id: string;
  name: string;
  category: string;
  placement: Placement;
  lines: { text: string; font: string; sizeMm: number; offsetMm: number }[];
}

/** Original typographic designs. Illustrated artwork needs licensed files before it can be added. */
export const READY_DESIGNS: ReadyDesign[] = [
  { id: 'your-identity', name: 'Your Identity', category: 'Minimal Typography', placement: 'BACK_CENTRE', lines: [{ text: 'YOUR STYLE', font: 'Arial', sizeMm: 30, offsetMm: -24 }, { text: 'YOUR IDENTITY', font: 'Arial', sizeMm: 22, offsetMm: 20 }] },
  { id: 'slow-days', name: 'Slow Days', category: 'Nature', placement: 'BACK_CENTRE', lines: [{ text: 'slow days', font: 'Georgia', sizeMm: 46, offsetMm: -10 }, { text: 'salt · sea · sun', font: 'Georgia', sizeMm: 16, offsetMm: 38 }] },
  { id: 'wander', name: 'Wander North', category: 'Travel', placement: 'BACK_CENTRE', lines: [{ text: 'WANDER', font: 'Impact', sizeMm: 56, offsetMm: -22 }, { text: '28.6° N  77.2° E', font: 'Courier New', sizeMm: 18, offsetMm: 34 }] },
  { id: 'street-01', name: 'Studio 01', category: 'Streetwear', placement: 'UPPER_BACK', lines: [{ text: 'STUDIO — 01', font: 'Impact', sizeMm: 34, offsetMm: 0 }] },
  { id: 'monogram', name: 'Monogram', category: 'Initials and Numbers', placement: 'RIGHT_CHEST', lines: [{ text: 'A·K', font: 'Georgia', sizeMm: 24, offsetMm: 0 }] },
  { id: 'number', name: 'Squad Number', category: 'Initials and Numbers', placement: 'BACK_CENTRE', lines: [{ text: 'YOUR NAME', font: 'Arial', sizeMm: 28, offsetMm: -70 }, { text: '07', font: 'Impact', sizeMm: 150, offsetMm: 30 }] },
];
