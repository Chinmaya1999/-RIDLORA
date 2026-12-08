import { BadRequestException, Injectable } from '@nestjs/common';
import { type Prisma } from '@platform/database';
import { CUSTOM_PRINT_SURCHARGE, MAX_QUANTITY, couponDiscount, gstRateBps, includedTax, lineTotal, shippingFor } from '@platform/shared';
import { COLOUR_CODES, SIZE_CODES, type Quote } from '@platform/types';
import { z } from 'zod';
import { type Owner, owns } from '../auth/ownership';
import { PrismaService } from '../prisma.service';

export const objectId = z.string().regex(/^[0-9a-f]{24}$/);

export const itemSchema = z.object({
  brand: z.enum(['men', 'women']),
  slug: z.string().min(1).max(120),
  colour: z.enum(COLOUR_CODES),
  size: z.enum(SIZE_CODES),
  quantity: z.number().int().min(1).max(MAX_QUANTITY),
  designId: objectId.optional(),
});
export const itemsSchema = z.array(itemSchema).min(1).max(30);
export type ItemInput = z.infer<typeof itemSchema>;

export interface PricedLine {
  input: ItemInput;
  brandId: string;
  variantId: string;
  inventoryId: string;
  skuCode: string;
  name: string;
  unitPrice: number;
  customCharge: number;
  total: number;
  available: number;
  design?: Prisma.JsonValue;
}

/** The single source of prices. Nothing sent by a browser is trusted as an amount. */
@Injectable()
export class PricingService {
  constructor(private readonly prisma: PrismaService) {}

  async line(input: ItemInput, owner: Owner): Promise<PricedLine> {
    const variant = await this.prisma.productVariant.findFirst({
      where: {
        active: true,
        colour: { is: { code: input.colour } },
        size: { is: { code: input.size } },
        product: {
          is: {
            slug: input.slug,
            status: 'ACTIVE',
            brand: { is: { slug: input.brand } },
            ...(process.env.NODE_ENV === 'production' ? { isSample: false } : {}),
          },
        },
      },
      include: { product: true, sku: { include: { inventory: true } } },
    });
    const inventory = variant?.sku?.inventory;
    if (!variant || !variant.sku || !inventory) throw new BadRequestException('An item in your bag is no longer available');
    const { product } = variant;

    let customCharge = 0;
    let design: Prisma.JsonValue | undefined;
    if (input.designId) {
      const saved = await this.prisma.customDesign.findUnique({ where: { id: input.designId } });
      if (!saved || !owns(owner, { userId: saved.userId, guestHash: saved.guestTokenHash }) || saved.productId !== product.id || saved.colour !== input.colour) {
        throw new BadRequestException('A custom design in your bag is not available. Please save it again.');
      }
      const surfaces = (saved.document as { surfaces: { layers: unknown[] }[] }).surfaces;
      customCharge = surfaces.filter((s) => s.layers.length > 0).length * CUSTOM_PRINT_SURCHARGE;
      design = saved.document;
    }

    const sale = product.salePrice !== null && product.salePrice < product.basePrice ? product.salePrice : null;
    const unitPrice = variant.priceOverride ?? sale ?? product.basePrice;
    return {
      input,
      brandId: product.brandId,
      variantId: variant.id,
      inventoryId: inventory.id,
      skuCode: variant.sku.code,
      name: product.name,
      unitPrice,
      customCharge,
      total: lineTotal(unitPrice + customCharge, input.quantity),
      available: Math.max(0, inventory.onHand - inventory.reserved),
      design,
    };
  }

  async coupon(code: string | undefined, subtotal: number, email?: string) {
    if (!code) return null;
    const coupon = await this.prisma.coupon.findUnique({ where: { code: code.trim().toUpperCase() } });
    const now = new Date();
    if (!coupon || !coupon.active || coupon.startsAt > now || (coupon.endsAt && coupon.endsAt < now)) throw new BadRequestException('That coupon is not valid');
    if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) throw new BadRequestException('That coupon has been used up');
    if (subtotal < coupon.minSubtotal) throw new BadRequestException('Your bag does not meet this coupon\'s minimum');
    if (email && (await this.prisma.couponRedemption.count({ where: { couponId: coupon.id, email } })) >= coupon.perUserLimit) {
      throw new BadRequestException('You have already used that coupon');
    }
    return coupon;
  }

  async quote(items: ItemInput[], owner: Owner, couponCode?: string, email?: string) {
    const lines = await Promise.all(items.map((i) => this.line(i, owner)));
    const subtotal = lines.reduce((sum, l) => sum + l.total, 0);
    const coupon = await this.coupon(couponCode, subtotal, email);
    const discount = coupon ? couponDiscount(coupon, subtotal) : 0;
    const shipping = coupon?.type === 'FREE_SHIPPING' ? 0 : shippingFor(subtotal - discount);
    // Spread the discount over lines so tax is computed on what is actually paid.
    let remaining = discount;
    const priced = lines.map((l, i) => {
      const share = i === lines.length - 1 ? remaining : Math.floor((discount * l.total) / subtotal);
      remaining -= share;
      const rate = gstRateBps(l.unitPrice + l.customCharge);
      return { ...l, discount: share, taxRateBps: rate, tax: includedTax(l.total - share, rate) };
    });
    const tax = priced.reduce((sum, l) => sum + l.tax, 0);
    return { lines: priced, coupon, subtotal, discount, shipping, tax, total: subtotal - discount + shipping };
  }

  static publicQuote(quote: Awaited<ReturnType<PricingService['quote']>>): Quote {
    return {
      lines: quote.lines.map((l) => ({
        name: l.name, unitPrice: l.unitPrice, customCharge: l.customCharge, total: l.total,
        inStock: l.available >= l.input.quantity, available: Math.min(l.available, MAX_QUANTITY),
      })),
      subtotal: quote.subtotal, discount: quote.discount, shipping: quote.shipping, tax: quote.tax, total: quote.total,
      couponCode: quote.coupon?.code ?? null,
    };
  }
}
