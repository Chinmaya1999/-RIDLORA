import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { type Prisma } from '@platform/database';
import { canTransition } from '@platform/shared';
import type { OrderStatus, OrderView } from '@platform/types';
import { randomInt } from 'node:crypto';
import type { Owner } from '../auth/ownership';
import { PrismaService } from '../prisma.service';
import { type ItemInput, PricingService } from './pricing.service';
import { RazorpayService } from './razorpay.service';

type Tx = Prisma.TransactionClient;
const HOLD_MINUTES = 30;
// Unpaid cash orders hold stock, so one buyer may only have a few open at once.
const MAX_OPEN_COD = 3;
const CLOSED = ['DELIVERED', 'CANCELLED', 'RETURN_REQUESTED', 'RETURNED', 'REFUND_PROCESSING', 'REFUNDED'] as const;

export interface PlaceOrder {
  items: ItemInput[];
  email: string;
  address: { fullName: string; phone: string; line1: string; line2?: string; city: string; state: string; pinCode: string };
  paymentMethod: 'RAZORPAY' | 'COD';
  couponCode?: string;
  note?: string;
  idempotencyKey: string;
}

export const viewInclude = {
  items: true,
  history: { orderBy: { createdAt: 'asc' as const } },
  shipments: true,
  payments: true,
};

export function toView(order: Prisma.OrderGetPayload<{ include: typeof viewInclude }>): OrderView {
  const shipment = order.shipments.at(-1);
  return {
    number: order.number,
    status: order.status,
    placedAt: order.placedAt.toISOString(),
    paymentMethod: order.paymentMethod,
    paid: order.payments.some((p) => p.status === 'CAPTURED'),
    subtotal: order.subtotal, discount: order.discountTotal, shipping: order.shippingTotal, tax: order.taxTotal, total: order.grandTotal,
    items: order.items.map((i) => ({
      id: i.id, name: i.productName, colour: i.colour, size: i.size, quantity: i.quantity, total: i.lineTotal, designId: i.designId,
    })),
    history: order.history.map((h) => ({ status: h.to, at: h.createdAt.toISOString() })),
    tracking: shipment?.awbCode ? { courier: shipment.courier, awb: shipment.awbCode, url: shipment.trackingUrl } : null,
    address: order.shippingAddress,
  };
}

@Injectable()
export class OrdersService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(OrdersService.name);
  private timer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService, private readonly pricing: PricingService, private readonly razorpay: RazorpayService) {}

  // Releases stock held by unpaid online orders. Safe to run on several instances.
  onModuleInit() {
    this.timer = setInterval(() => void this.expireUnpaid().catch((e) => this.log.error(e)), 5 * 60_000);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async expireUnpaid(): Promise<void> {
    const stale = await this.prisma.order.findMany({
      where: { status: { in: ['PENDING_PAYMENT', 'PAYMENT_FAILED'] }, reservedUntil: { lt: new Date() } },
      select: { id: true },
    });
    for (const { id } of stale) await this.transition(id, 'CANCELLED', { note: 'Payment not received in time' });
  }

  async place(input: PlaceOrder, owner: Owner) {
    const { userId } = owner;
    const existing = await this.prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (existing) {
      if (existing.email !== input.email) throw new ConflictException('Please refresh and try again');
      return this.paymentDetails(existing.id);
    }
    if (input.paymentMethod === 'RAZORPAY' && !this.razorpay.enabled) throw new BadRequestException('Online payment is not available yet');

    if (input.paymentMethod === 'COD') {
      const open = await this.prisma.order.count({
        where: { paymentMethod: 'COD', status: { notIn: [...CLOSED] }, OR: [{ email: input.email }, { phone: input.address.phone }] },
      });
      if (open >= MAX_OPEN_COD) throw new BadRequestException('You have several cash orders on the way. Please wait for one to arrive.');
    }

    const quote = await this.pricing.quote(input.items, owner, input.couponCode, input.email);
    const number = `RM${new Date().toISOString().slice(2, 10).replaceAll('-', '')}${randomInt(100000, 1000000)}`;
    const online = input.paymentMethod === 'RAZORPAY';
    const hasCustom = quote.lines.some((l) => l.input.designId);
    const address = { ...input.address, country: 'IN' };

    const order = await this.prisma.$transaction(async (tx) => {
      for (const line of quote.lines) await this.reserve(tx, line.inventoryId, line.input.quantity, number);

      const created = await tx.order.create({
        data: {
          number,
          idempotencyKey: input.idempotencyKey,
          userId,
          email: input.email,
          phone: input.address.phone,
          paymentMethod: input.paymentMethod,
          status: online ? 'PENDING_PAYMENT' : 'PAYMENT_CONFIRMED',
          reservedUntil: online ? new Date(Date.now() + HOLD_MINUTES * 60_000) : null,
          subtotal: quote.subtotal, discountTotal: quote.discount, shippingTotal: quote.shipping, taxTotal: quote.tax, grandTotal: quote.total,
          couponId: quote.coupon?.id,
          shippingAddress: address,
          hasCustomItems: hasCustom,
          customerNote: input.note,
        },
      });
      for (const l of quote.lines) {
        await tx.orderItem.create({
          data: {
            orderId: created.id, brandId: l.brandId, variantId: l.variantId, designId: l.input.designId,
            productName: l.name, skuCode: l.skuCode, colour: l.input.colour, size: l.input.size, quantity: l.input.quantity,
            unitPrice: l.unitPrice, customCharge: l.customCharge, discount: l.discount, taxRateBps: l.taxRateBps, tax: l.tax,
            lineTotal: l.total, designSnapshot: l.design ?? undefined,
          },
        });
        if (l.input.designId) {
          await tx.customDesign.update({ where: { id: l.input.designId }, data: { lockedAt: new Date(), reviewStatus: 'PENDING' } });
        }
      }
      await tx.orderStatusHistory.create({ data: { orderId: created.id, to: created.status } });
      await tx.payment.create({ data: { orderId: created.id, method: input.paymentMethod, amount: quote.total } });
      if (quote.coupon) {
        // Conditional update: simultaneous orders cannot take a coupon past its limit.
        const { count } = await tx.coupon.updateMany({
          where: { id: quote.coupon.id, usedCount: quote.coupon.usedCount },
          data: { usedCount: { increment: 1 } },
        });
        if (count !== 1) throw new ConflictException('The coupon was just used; please try again');
        await tx.couponRedemption.create({ data: { couponId: quote.coupon.id, orderId: created.id, email: input.email } });
      }
      return created;
    }, { timeout: 30000 });

    // A custom COD order goes straight to artwork review.
    if (!online && hasCustom) await this.transition(order.id, 'ARTWORK_REVIEW', {});
    return this.paymentDetails(order.id);
  }

  private async paymentDetails(orderId: string) {
    const order = await this.prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: { payments: true } });
    const payment = order.payments[0];
    if (order.paymentMethod !== 'RAZORPAY' || order.status !== 'PENDING_PAYMENT' || !payment) return { number: order.number, total: order.grandTotal };
    let providerOrderId = payment.providerOrderId;
    if (!providerOrderId) {
      providerOrderId = (await this.razorpay.createOrder(order.grandTotal, order.number)).id;
      await this.prisma.payment.update({ where: { id: payment.id }, data: { providerOrderId } });
    }
    return { number: order.number, total: order.grandTotal, razorpay: { keyId: this.razorpay.keyId!, orderId: providerOrderId } };
  }

  /** Called by the verified checkout callback and by the webhook; repeating it is harmless. */
  async markPaid(providerOrderId: string, providerPaymentId: string): Promise<void> {
    const payment = await this.prisma.payment.findFirst({ where: { providerOrderId }, include: { order: true } });
    if (!payment) throw new NotFoundException('Unknown payment');
    if (payment.status === 'CAPTURED' || payment.status === 'REFUNDED') return;
    await this.prisma.payment.update({ where: { id: payment.id }, data: { status: 'CAPTURED', providerPaymentId } });

    const { order } = payment;
    if (order.status === 'CANCELLED') {
      // Money arrived after the hold expired: flag it for refund rather than ship unreserved stock.
      await this.transition(order.id, 'REFUND_PROCESSING', { note: 'Paid after cancellation: refund required' });
      return;
    }
    await this.transition(order.id, 'PAYMENT_CONFIRMED', {});
    await this.prisma.order.update({ where: { id: order.id }, data: { reservedUntil: null } });
    if (order.hasCustomItems) await this.transition(order.id, 'ARTWORK_REVIEW', {});
  }

  async transition(orderId: string, to: OrderStatus, meta: { note?: string; actorId?: string }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
      if (!order) throw new NotFoundException('Order not found');
      if (!canTransition(order.status, to, { hasCustomItems: order.hasCustomItems })) {
        throw new BadRequestException(`An order cannot move from ${order.status} to ${to}`);
      }
      // Conditional update: two callers cannot both apply stock effects.
      const { count } = await tx.order.updateMany({ where: { id: orderId, status: order.status }, data: { status: to } });
      if (count !== 1) throw new ConflictException('The order changed; please reload');
      await tx.orderStatusHistory.create({ data: { orderId, from: order.status, to, note: meta.note, actorId: meta.actorId } });

      const shipped = await tx.orderStatusHistory.count({ where: { orderId, to: 'SHIPPED' } });
      for (const item of order.items) {
        const inventory = await tx.inventory.findFirst({ where: { sku: { is: { variantId: item.variantId } } } });
        if (!inventory) continue;
        const move = async (type: 'RELEASED' | 'SOLD' | 'RETURNED', data: Prisma.InventoryUpdateInput) => {
          await tx.inventory.update({ where: { id: inventory.id }, data });
          await tx.stockMovement.create({ data: { inventoryId: inventory.id, type, quantity: item.quantity, reference: order.number, actorId: meta.actorId } });
        };
        if (to === 'SHIPPED') await move('SOLD', { onHand: { decrement: item.quantity }, reserved: { decrement: item.quantity } });
        else if (to === 'CANCELLED' && !shipped) await move('RELEASED', { reserved: { decrement: item.quantity } });
        else if (to === 'RETURNED') await move('RETURNED', { onHand: { increment: item.quantity } });
      }
    }, { timeout: 30000 });
  }

  private async reserve(tx: Tx, inventoryId: string, quantity: number, reference: string) {
    const stock = await tx.inventory.findUniqueOrThrow({ where: { id: inventoryId } });
    if (stock.onHand - stock.reserved < quantity) throw new BadRequestException('Not enough stock for an item in your bag');
    const { count } = await tx.inventory.updateMany({
      where: { id: inventoryId, onHand: stock.onHand, reserved: stock.reserved },
      data: { reserved: stock.reserved + quantity },
    });
    if (count !== 1) throw new ConflictException('Stock changed while ordering; please try again');
    await tx.stockMovement.create({ data: { inventoryId, type: 'RESERVED', quantity, reference } });
  }
}
