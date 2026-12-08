import { BadRequestException, Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { ProductCard, ProductDetail } from '@platform/types';
import { PrismaService } from '../prisma.service';
import { listQuerySchema, toCard, toDetail } from './mapping';

const include = {
  brand: { select: { code: true } },
  category: { select: { slug: true, garmentType: true } },
  images: { orderBy: { position: 'asc' }, include: { colour: { select: { code: true } } } },
  variants: {
    where: { active: true },
    include: {
      colour: { select: { code: true } },
      size: { select: { code: true } },
      sku: { include: { inventory: { select: { onHand: true, reserved: true } } } },
    },
  },
} as const;

/** Sample products must never be served in production. */
const visible = () => ({
  status: 'ACTIVE' as const,
  ...(process.env.NODE_ENV === 'production' ? { isSample: false } : {}),
});

// The storefront server calls these on behalf of every visitor, so the limit is higher.
@Throttle({ default: { limit: 1200, ttl: 60_000 } })
@Controller('products')
export class CatalogueController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@Query() raw: Record<string, unknown>): Promise<ProductCard[]> {
    const parsed = listQuerySchema.safeParse(raw);
    if (!parsed.success) throw new BadRequestException('Invalid catalogue query');
    const { brand, category, colour, featured, sort, limit } = parsed.data;

    const products = await this.prisma.product.findMany({
      where: {
        ...visible(),
        ...(brand ? { brand: { is: { slug: brand } } } : {}),
        ...(category ? { category: { is: { slug: category } } } : {}),
        ...(colour ? { variants: { some: { active: true, colour: { is: { code: colour } } } } } : {}),
        ...(featured ? { featured: true } : {}),
      },
      include,
      orderBy: { createdAt: 'desc' },
    });
    // Best sellers come from real order lines; nothing is shown until something has sold.
    let ranked = products;
    if (sort === 'best') {
      const sold = await this.prisma.orderItem.findMany({
        where: { order: { is: { status: { notIn: ['PENDING_PAYMENT', 'PAYMENT_FAILED', 'CANCELLED', 'REFUNDED', 'RETURNED'] } } } },
        select: { quantity: true, variant: { select: { productId: true } } },
      });
      const units = new Map<string, number>();
      for (const s of sold) units.set(s.variant.productId, (units.get(s.variant.productId) ?? 0) + s.quantity);
      ranked = products.filter((p) => units.has(p.id)).sort((a, b) => units.get(b.id)! - units.get(a.id)!);
    }
    const cards = ranked.map(toCard);
    // Sorted here because the selling price depends on whether a sale price applies.
    if (sort === 'price-asc' || sort === 'price-desc') cards.sort((a, b) => (sort === 'price-asc' ? a.price - b.price : b.price - a.price));
    return cards.slice(0, limit);
  }

  @Get(':brand/:slug')
  async detail(@Param('brand') brand: string, @Param('slug') slug: string): Promise<ProductDetail> {
    const product = await this.prisma.product.findFirst({
      where: { ...visible(), slug, brand: { is: { slug: brand } } },
      include,
    });
    if (!product) throw new NotFoundException('Product not found');
    return toDetail(product);
  }
}
