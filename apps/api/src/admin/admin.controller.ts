import { BadRequestException, Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ORDER_STATUSES, SIZE_CODES } from '@platform/types';
import type { Request } from 'express';
import { z } from 'zod';
import { PermissionsGuard, Requires } from '../auth/permissions.guard';
import { OrdersService } from '../commerce/orders.service';
import { objectId } from '../commerce/pricing.service';
import { RazorpayService } from '../commerce/razorpay.service';
import { token } from '../common/crypto';
import { parse } from '../common/validate';
import { PrismaService } from '../prisma.service';
import { imageInfo } from '../designs/image-info';
import { MAX_PHOTOS, MIN_PHOTOS, newPhotosSchema, photoSchema } from './product-photos';

type AdminRequest = Request & { actorId: string };
const NOT_REVENUE = ['PENDING_PAYMENT', 'PAYMENT_FAILED', 'CANCELLED', 'REFUND_PROCESSING', 'REFUNDED', 'RETURNED'] as const;
// Prisma on MongoDB: `null` alone does not match a field that was never written.
const STILL_SUBSCRIBED = { OR: [{ unsubscribedAt: null }, { unsubscribedAt: { isSet: false } }] };
const rupees = z.number().int().min(100).max(10_000_000);

@UseGuards(PermissionsGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly prisma: PrismaService, private readonly orders: OrdersService, private readonly razorpay: RazorpayService) {}

  private audit(request: AdminRequest, action: string, entity: string, entityId: string, changes?: object) {
    return this.prisma.auditLog.create({ data: { actorId: request.actorId, action, entity, entityId, changes, ipAddress: request.ip } });
  }

  @Requires('reports:read')
  @Get('summary')
  async summary() {
    const since = new Date(Date.now() - 30 * 86400_000);
    const [orders, customers, brands, inventory, items, subscribers] = await Promise.all([
      this.prisma.order.findMany({ select: { status: true, grandTotal: true, placedAt: true, hasCustomItems: true } }),
      this.prisma.user.count({ where: { role: { is: { code: 'CUSTOMER' } } } }),
      this.prisma.brand.findMany(),
      this.prisma.inventory.findMany({ include: { sku: { include: { variant: { include: { product: true, colour: true, size: true } } } } } }),
      this.prisma.orderItem.findMany({ where: { order: { is: { status: { notIn: [...NOT_REVENUE] } } } } }),
      this.prisma.newsletterSubscriber.count({ where: STILL_SUBSCRIBED }),
    ]);
    const sales = orders.filter((o) => !(NOT_REVENUE as readonly string[]).includes(o.status));
    const group = (key: (i: (typeof items)[number]) => string) => {
      const totals = new Map<string, { units: number; revenue: number }>();
      for (const i of items) {
        const row = totals.get(key(i)) ?? { units: 0, revenue: 0 };
        totals.set(key(i), { units: row.units + i.quantity, revenue: row.revenue + i.lineTotal - i.discount });
      }
      return [...totals].map(([label, v]) => ({ label, ...v })).sort((a, b) => b.revenue - a.revenue);
    };
    const days = Array.from({ length: 30 }, (_, i) => new Date(since.getTime() + (i + 1) * 86400_000).toISOString().slice(0, 10));
    return {
      revenue: sales.reduce((s, o) => s + o.grandTotal, 0),
      orders: orders.length,
      pending: orders.filter((o) => !['DELIVERED', 'CANCELLED', 'REFUNDED', 'RETURNED'].includes(o.status)).length,
      delivered: orders.filter((o) => o.status === 'DELIVERED').length,
      custom: orders.filter((o) => o.hasCustomItems).length,
      customers,
      subscribers,
      daily: days.map((day) => ({ day, revenue: sales.filter((o) => o.placedAt.toISOString().startsWith(day)).reduce((s, o) => s + o.grandTotal, 0) })),
      byBrand: group((i) => brands.find((b) => b.id === i.brandId)?.name ?? '—'),
      byProduct: group((i) => i.productName).slice(0, 10),
      byColour: group((i) => i.colour),
      bySize: group((i) => i.size),
      lowStock: inventory
        .filter((i) => i.sku.variant.product.status === 'ACTIVE' && i.onHand - i.reserved <= i.lowStockThreshold)
        .slice(0, 50)
        .map((i) => ({ sku: i.sku.code, product: i.sku.variant.product.name, colour: i.sku.variant.colour.code, size: i.sku.variant.size.code, available: i.onHand - i.reserved })),
    };
  }

  @Requires('orders:read')
  @Get('orders')
  async list(@Query() query: unknown) {
    const { status, brand } = parse(z.object({ status: z.enum(ORDER_STATUSES).optional(), brand: z.enum(['men', 'women']).optional() }), query);
    const orders = await this.prisma.order.findMany({
      where: { ...(status ? { status } : {}), ...(brand ? { items: { some: { brand: { is: { slug: brand } } } } } : {}) },
      orderBy: { placedAt: 'desc' }, take: 200, include: { payments: true },
    });
    return orders.map((o) => ({
      id: o.id, number: o.number, placedAt: o.placedAt, status: o.status, total: o.grandTotal, email: o.email,
      method: o.paymentMethod, paid: o.payments.some((p) => p.status === 'CAPTURED'), custom: o.hasCustomItems,
    }));
  }

  @Requires('orders:read')
  @Get('orders/:id')
  async detail(@Param('id') id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: parse(objectId, id) },
      include: { items: { include: { brand: true, design: { include: { assets: true } } } }, history: { orderBy: { createdAt: 'asc' } }, payments: true, shipments: true, refunds: true },
    });
    if (!order) throw new NotFoundException();
    return {
      ...order,
      idempotencyKey: undefined,
      items: order.items.map((i) => ({
        ...i,
        design: i.design && {
          id: i.design.id, reviewStatus: i.design.reviewStatus,
          files: i.design.assets.map((a) => ({ kind: a.kind, url: `/api/v1/files/${a.storageKey}`, width: a.width, height: a.height })),
        },
      })),
    };
  }

  @Requires('orders:write')
  @Post('orders/:id/status')
  @HttpCode(204)
  async status(@Param('id') id: string, @Body() body: unknown, @Req() request: AdminRequest) {
    const { status, note, courier, awb } = parse(
      z.object({ status: z.enum(ORDER_STATUSES), note: z.string().max(300).optional(), courier: z.string().max(60).optional(), awb: z.string().max(60).optional() }),
      body,
    );
    const orderId = parse(objectId, id);
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { items: { include: { design: true } }, payments: true } });
    if (!order) throw new NotFoundException();
    if (status === 'ARTWORK_APPROVED' && order.items.some((i) => i.design && i.design.reviewStatus !== 'APPROVED')) {
      throw new BadRequestException('Approve every design first');
    }
    if (status === 'SHIPPED' && (!courier || !awb)) throw new BadRequestException('Enter the courier and tracking number');
    if (['PAYMENT_CONFIRMED', 'PAYMENT_FAILED', 'REFUNDED'].includes(status)) {
      throw new BadRequestException('Payment states are set by the payment provider or the refund action');
    }
    await this.orders.transition(orderId, status, { note, actorId: request.actorId });
    if (status === 'SHIPPED') await this.prisma.shipment.create({ data: { orderId, courier, awbCode: awb, status: 'IN_TRANSIT' } });
    // Cash is collected on delivery.
    if (status === 'DELIVERED' && order.paymentMethod === 'COD') {
      await this.prisma.payment.updateMany({ where: { orderId }, data: { status: 'CAPTURED' } });
    }
    await this.audit(request, 'order.status', 'Order', orderId, { status, note });
  }

  @Requires('refunds:write')
  @Post('orders/:id/refund')
  @HttpCode(204)
  async refund(@Param('id') id: string, @Body() body: unknown, @Req() request: AdminRequest) {
    const { reason, manualConfirmed } = parse(z.object({ reason: z.string().min(3).max(300), manualConfirmed: z.boolean().optional() }), body);
    const orderId = parse(objectId, id);
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { payments: true, refunds: true } });
    const payment = order?.payments.find((p) => p.status === 'CAPTURED');
    if (!order || !payment) throw new BadRequestException('No captured payment to refund');
    if (order.refunds.length) throw new BadRequestException('A refund has already been recorded');
    if (order.status !== 'REFUND_PROCESSING') throw new BadRequestException('Move the order to Refund Processing first');
    if (payment.method === 'COD' && !manualConfirmed) throw new BadRequestException('Confirm that you returned the cash or bank transfer yourself');

    // The refund row is written first so a repeat click cannot pay twice.
    const refund = await this.prisma.refund.create({ data: { orderId, paymentId: payment.id, amount: payment.amount, reason, idempotencyKey: `full:${orderId}` } });
    const providerRefundId = payment.method === 'RAZORPAY' ? (await this.razorpay.refund(payment.providerPaymentId!, payment.amount)).id : undefined;
    await this.prisma.refund.update({ where: { id: refund.id }, data: { status: 'PROCESSED', providerRefundId } });
    await this.prisma.payment.update({ where: { id: payment.id }, data: { status: 'REFUNDED' } });
    await this.orders.transition(orderId, 'REFUNDED', { note: reason, actorId: request.actorId });
    await this.audit(request, 'order.refund', 'Order', orderId, { amount: payment.amount });
  }

  @Requires('designs:review')
  @Post('designs/:id/review')
  @HttpCode(204)
  async review(@Param('id') id: string, @Body() body: unknown, @Req() request: AdminRequest) {
    const { approve, note } = parse(z.object({ approve: z.boolean(), note: z.string().max(300).optional() }), body);
    await this.prisma.customDesign.update({ where: { id: parse(objectId, id) }, data: { reviewStatus: approve ? 'APPROVED' : 'REJECTED', reviewNote: note } });
    await this.audit(request, approve ? 'design.approve' : 'design.reject', 'CustomDesign', id, { note });
  }

  @Requires('products:read')
  @Get('products')
  async products() {
    const products = await this.prisma.product.findMany({
      include: { brand: true, category: true, images: { orderBy: { position: 'asc' }, include: { colour: true } }, variants: { include: { colour: true, size: true, sku: { include: { inventory: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
    return products.map((p) => ({
      id: p.id, name: p.name, brand: p.brand.name, category: p.category.name, price: p.basePrice, salePrice: p.salePrice,
      status: p.status, featured: p.featured, isSample: p.isSample,
      photos: p.images.map((i) => ({ id: i.id, url: `/api/v1/media/${i.storageKey}`, colour: i.colour?.code ?? null, concept: !!i.isConcept })),
      stock: p.variants.flatMap((v) => (v.sku?.inventory ? [{ inventoryId: v.sku.inventory.id, sku: v.sku.code, colour: v.colour.code, size: v.size.code, onHand: v.sku.inventory.onHand, reserved: v.sku.inventory.reserved }] : [])),
    }));
  }

  @Requires('products:write')
  @Post('products')
  async create(@Body() body: unknown, @Req() request: AdminRequest) {
    const input = parse(z.object({
      brand: z.enum(['men', 'women']), category: z.string().max(40), name: z.string().trim().min(3).max(100),
      description: z.string().trim().min(10).max(3000), price: rupees, fabricDetails: z.string().max(300).optional(),
      careDetails: z.string().max(300).optional(), sizes: z.array(z.enum(SIZE_CODES)).min(1), photos: newPhotosSchema,
    }), body);
    const photos = await this.checkUploads(input.photos);
    const category = await this.prisma.category.findFirst({ where: { slug: input.category, brand: { is: { slug: input.brand } } }, include: { brand: true } });
    if (!category) throw new BadRequestException('Unknown category');
    const slug = `${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${token(3).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`;
    const colours = await this.prisma.colour.findMany();
    const sizes = await this.prisma.size.findMany({ where: { code: { in: input.sizes } } });
    // New products start as drafts with zero stock until you publish them.
    const product = await this.prisma.product.create({
      data: {
        brandId: category.brandId, categoryId: category.id, name: input.name, slug, description: input.description,
        basePrice: input.price, fabricDetails: input.fabricDetails, careDetails: input.careDetails, customisable: true,
      },
    });
    for (const colour of colours) {
      for (const size of sizes) {
        const variant = await this.prisma.productVariant.create({ data: { productId: product.id, colourId: colour.id, sizeId: size.id } });
        const sku = await this.prisma.sku.create({ data: { variantId: variant.id, code: `${category.brand.code.slice(0, 3)}-${product.id.slice(-6)}-${colour.code}-${size.code}`.toUpperCase() } });
        await this.prisma.inventory.create({ data: { skuId: sku.id } });
      }
    }
    await this.attach(product.id, input.name, photos, 0);
    await this.audit(request, 'product.create', 'Product', product.id, { photos: photos.length });
    return { id: product.id };
  }

  @Requires('products:write')
  @Patch('products/:id')
  @HttpCode(204)
  async update(@Param('id') id: string, @Body() body: unknown, @Req() request: AdminRequest) {
    const changes = parse(z.object({
      name: z.string().trim().min(3).max(100).optional(), basePrice: rupees.optional(), salePrice: rupees.nullable().optional(),
      status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).optional(), featured: z.boolean().optional(), isSample: z.literal(false).optional(),
    }), body);
    if (changes.status === 'ACTIVE') {
      const count = await this.prisma.productImage.count({ where: { productId: parse(objectId, id) } });
      if (count < MIN_PHOTOS) throw new BadRequestException(`Add at least ${MIN_PHOTOS} photos before publishing`);
    }
    await this.prisma.product.update({ where: { id: parse(objectId, id) }, data: changes });
    await this.audit(request, 'product.update', 'Product', id, changes);
  }

  // ---------- product photos ----------

  /** Stores one picture; it appears on the shop only once attached to a product. */
  @Requires('products:write')
  @Post('images')
  async uploadImage(@Req() request: AdminRequest) {
    const data: unknown = request.body;
    if (!Buffer.isBuffer(data)) throw new BadRequestException('Send a PNG or JPEG image');
    const info = imageInfo(data);
    if (!info || info.width < 400 || info.height < 400 || info.width > 6000 || info.height > 6000) throw new BadRequestException('Photos must be PNG or JPEG, between 400 and 6000 pixels on each side');
    const key = token(24);
    await this.prisma.fileBlob.create({ data: { key, mimeType: info.mime, data: new Uint8Array(data) } });
    return { key, width: info.width, height: info.height };
  }

  @Requires('products:write')
  @Post('products/:id/photos')
  async addPhotos(@Param('id') id: string, @Body() body: unknown, @Req() request: AdminRequest) {
    const { photos } = parse(z.object({ photos: z.array(photoSchema).min(1).max(MAX_PHOTOS) }), body);
    const product = await this.prisma.product.findUniqueOrThrow({ where: { id: parse(objectId, id) }, include: { images: true } });
    if (product.images.length + photos.length > MAX_PHOTOS) throw new BadRequestException(`A product can have up to ${MAX_PHOTOS} photos`);
    const checked = await this.checkUploads(photos);
    const next = Math.max(-1, ...product.images.map((i) => i.position)) + 1;
    await this.attach(product.id, product.name, checked, next);
    await this.audit(request, 'product.photos.add', 'Product', id, { count: photos.length });
    return { added: photos.length };
  }

  @Requires('products:write')
  @Post('photos/:id/first')
  @HttpCode(204)
  async makeFirst(@Param('id') id: string, @Req() request: AdminRequest) {
    const image = await this.prisma.productImage.findUniqueOrThrow({ where: { id: parse(objectId, id) } });
    const others = await this.prisma.productImage.findMany({ where: { productId: image.productId }, orderBy: { position: 'asc' } });
    for (const [position, other] of [image, ...others.filter((o) => o.id !== image.id)].entries()) {
      await this.prisma.productImage.update({ where: { id: other.id }, data: { position } });
    }
    await this.audit(request, 'product.photos.order', 'Product', image.productId);
  }

  @Requires('products:write')
  @Delete('photos/:id')
  @HttpCode(204)
  async removePhoto(@Param('id') id: string, @Req() request: AdminRequest) {
    const image = await this.prisma.productImage.findUniqueOrThrow({ where: { id: parse(objectId, id) }, include: { product: true } });
    const count = await this.prisma.productImage.count({ where: { productId: image.productId } });
    if (image.product.status === 'ACTIVE' && count <= MIN_PHOTOS) throw new BadRequestException(`A published product needs at least ${MIN_PHOTOS} photos. Add another first.`);
    await this.prisma.productImage.delete({ where: { id } });
    if (!(await this.prisma.productImage.findFirst({ where: { storageKey: image.storageKey } }))) {
      await this.prisma.fileBlob.deleteMany({ where: { key: image.storageKey } });
    }
    await this.audit(request, 'product.photos.remove', 'Product', image.productId);
  }

  /** Every key must be a stored picture that no product uses yet. */
  private async checkUploads(photos: { key: string; colour: string | null }[]) {
    const keys = photos.map((p) => p.key);
    const [blobs, used, colours] = await Promise.all([
      this.prisma.fileBlob.findMany({ where: { key: { in: keys } }, select: { key: true, data: true } }),
      this.prisma.productImage.count({ where: { storageKey: { in: keys } } }),
      this.prisma.colour.findMany(),
    ]);
    // Customer artwork shares the file store, so it is excluded explicitly.
    const customer = await this.prisma.uploadedAsset.count({ where: { storageKey: { in: keys } } });
    if (blobs.length !== keys.length || used || customer) throw new BadRequestException('Upload the photos again');
    return photos.map((p) => {
      const info = imageInfo(Buffer.from(blobs.find((b) => b.key === p.key)!.data));
      if (!info) throw new BadRequestException('Upload the photos again');
      return { key: p.key, colourId: colours.find((c) => c.code === p.colour)?.id, width: info.width, height: info.height };
    });
  }

  private async attach(productId: string, name: string, photos: { key: string; colourId?: string; width: number; height: number }[], from: number) {
    for (const [i, photo] of photos.entries()) {
      await this.prisma.productImage.create({
        data: { productId, colourId: photo.colourId, view: 'LIFESTYLE', storageKey: photo.key, altText: name, width: photo.width, height: photo.height, position: from + i },
      });
    }
  }

  @Requires('inventory:write')
  @Patch('inventory/:id')
  @HttpCode(204)
  async stock(@Param('id') id: string, @Body() body: unknown, @Req() request: AdminRequest) {
    const { onHand } = parse(z.object({ onHand: z.number().int().min(0).max(100000) }), body);
    const inventory = await this.prisma.inventory.findUniqueOrThrow({ where: { id: parse(objectId, id) } });
    if (onHand < inventory.reserved) throw new BadRequestException(`${inventory.reserved} units are reserved by open orders`);
    await this.prisma.inventory.update({ where: { id }, data: { onHand } });
    await this.prisma.stockMovement.create({ data: { inventoryId: id, type: 'ADJUSTED', quantity: onHand - inventory.onHand, actorId: request.actorId } });
    await this.audit(request, 'inventory.set', 'Inventory', id, { from: inventory.onHand, to: onHand });
  }

  @Requires('marketing:write')
  @Get('coupons')
  coupons() {
    return this.prisma.coupon.findMany({ orderBy: { startsAt: 'desc' } });
  }

  @Requires('marketing:write')
  @Post('coupons')
  async coupon(@Body() body: unknown, @Req() request: AdminRequest) {
    const input = parse(z.object({
      code: z.string().regex(/^[A-Z0-9]{3,20}$/, 'use 3–20 capital letters or digits'), type: z.enum(['PERCENT', 'FIXED', 'FREE_SHIPPING']),
      value: z.number().int().min(0), minSubtotal: z.number().int().min(0).default(0), usageLimit: z.number().int().min(1).optional(),
    }), body);
    if (input.type === 'PERCENT' && input.value > 9000) throw new BadRequestException('A percentage coupon cannot exceed 90%');
    if (await this.prisma.coupon.findUnique({ where: { code: input.code } })) throw new BadRequestException('That code exists');
    const coupon = await this.prisma.coupon.create({ data: { ...input, startsAt: new Date() } });
    await this.audit(request, 'coupon.create', 'Coupon', coupon.id, input);
    return coupon;
  }

  @Requires('marketing:write')
  @Patch('coupons/:id')
  @HttpCode(204)
  async toggleCoupon(@Param('id') id: string, @Body() body: unknown, @Req() request: AdminRequest) {
    const changes = parse(z.object({ active: z.boolean() }), body);
    await this.prisma.coupon.update({ where: { id: parse(objectId, id) }, data: changes });
    await this.audit(request, 'coupon.update', 'Coupon', id, changes);
  }

  @Requires('marketing:write')
  @Get('reviews')
  reviews() {
    return this.prisma.review.findMany({ include: { product: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: 100 });
  }

  @Requires('marketing:write')
  @Patch('reviews/:id')
  @HttpCode(204)
  async moderate(@Param('id') id: string, @Body() body: unknown, @Req() request: AdminRequest) {
    const changes = parse(z.object({ status: z.enum(['PUBLISHED', 'REJECTED']) }), body);
    await this.prisma.review.update({ where: { id: parse(objectId, id) }, data: changes });
    await this.audit(request, 'review.moderate', 'Review', id, changes);
  }

  @Requires('customers:read')
  @Get('customers')
  async customers() {
    const users = await this.prisma.user.findMany({
      where: { role: { is: { code: 'CUSTOMER' } } }, include: { orders: { select: { grandTotal: true, status: true } } }, orderBy: { createdAt: 'desc' }, take: 200,
    });
    return users.map((u) => ({
      id: u.id, name: u.name, email: u.email, joined: u.createdAt, orders: u.orders.length,
      spent: u.orders.filter((o) => !(NOT_REVENUE as readonly string[]).includes(o.status)).reduce((s, o) => s + o.grandTotal, 0),
    }));
  }

  @Requires('marketing:write')
  @Get('subscribers')
  subscribers() {
    return this.prisma.newsletterSubscriber.findMany({ where: STILL_SUBSCRIBED, orderBy: { consentedAt: 'desc' } });
  }
}
