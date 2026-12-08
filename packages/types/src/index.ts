export const BRAND_CODES = ['RIDLORA', 'MORVIKAFASHION'] as const;
export type BrandCode = (typeof BRAND_CODES)[number];

export const COLOUR_CODES = ['JET_BLACK', 'OFF_WHITE', 'CHARCOAL_GREY', 'FOREST_GREEN', 'NAVY_BLUE'] as const;
export type ColourCode = (typeof COLOUR_CODES)[number];

export const SIZE_CODES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;
export type SizeCode = (typeof SIZE_CODES)[number];

export const GARMENT_TYPES = ['ROUND_NECK', 'POLO', 'PULLOVER_HOODIE', 'ZIP_HOODIE'] as const;
export type GarmentType = (typeof GARMENT_TYPES)[number];

export const PLACEMENTS = [
  'FRONT_CENTRE', 'LEFT_CHEST', 'RIGHT_CHEST', 'BACK_CENTRE', 'UPPER_BACK', 'LEFT_SLEEVE', 'RIGHT_SLEEVE',
] as const;
export type Placement = (typeof PLACEMENTS)[number];

export const ORDER_STATUSES = [
  'PENDING_PAYMENT', 'PAYMENT_CONFIRMED', 'ARTWORK_REVIEW', 'ARTWORK_APPROVED', 'PRODUCTION', 'QUALITY_CHECK',
  'PACKED', 'SHIPPED', 'DELIVERED', 'PAYMENT_FAILED', 'CANCELLED', 'RETURN_REQUESTED', 'RETURNED',
  'REFUND_PROCESSING', 'REFUNDED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ROLE_CODES = [
  'SUPER_ADMIN', 'PRODUCT_MANAGER', 'ORDER_MANAGER', 'DESIGN_MANAGER', 'MARKETING_MANAGER', 'CUSTOMER',
] as const;
export type RoleCode = (typeof ROLE_CODES)[number];

export interface HealthResponse {
  status: 'ok' | 'degraded';
  database: 'up' | 'down';
}

export interface ProductPhoto {
  url: string;
  /** Null when the photo is not specific to one colour. */
  colour: ColourCode | null;
  alt: string;
  /** Concept imagery rather than a photograph of real stock. */
  concept: boolean;
}

export interface ProductCard {
  photos: ProductPhoto[];
  slug: string;
  name: string;
  brand: BrandCode;
  garmentType: GarmentType;
  categorySlug: string;
  /** Paise. */
  price: number;
  /** Original price in paise when the product is on sale. */
  compareAtPrice: number | null;
  colours: ColourCode[];
  isSample: boolean;
}

export interface ProductDetail extends ProductCard {
  id: string;
  customisable: boolean;
  description: string;
  fabricDetails: string | null;
  careDetails: string | null;
  variants: { colour: ColourCode; size: SizeCode; inStock: boolean }[];
}

export interface Quote {
  lines: { name: string; unitPrice: number; customCharge: number; total: number; inStock: boolean; available: number }[];
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
  couponCode: string | null;
}

export interface OrderView {
  number: string;
  status: OrderStatus;
  placedAt: string;
  paymentMethod: 'RAZORPAY' | 'COD';
  paid: boolean;
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
  items: { id: string; name: string; colour: ColourCode; size: SizeCode; quantity: number; total: number; designId: string | null }[];
  history: { status: OrderStatus; at: string }[];
  tracking: { courier: string | null; awb: string; url: string | null } | null;
  address: { fullName: string; line1: string; line2: string | null; city: string; state: string; pinCode: string };
}
