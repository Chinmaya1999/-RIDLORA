import { BadRequestException, Body, Controller, Get, Headers, HttpCode, NotFoundException, Param, Post, Query, RawBodyRequest, Req, UnauthorizedException } from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { z } from 'zod';
import { SessionService } from '../auth/session.service';
import { parse } from '../common/validate';
import { PrismaService } from '../prisma.service';
import { OrdersService, toView, viewInclude } from './orders.service';
import { PricingService, itemsSchema, objectId } from './pricing.service';
import { RazorpayService } from './razorpay.service';

const quoteSchema = z.object({ items: itemsSchema, couponCode: z.string().max(40).optional() });

const orderSchema = z.object({
  items: itemsSchema,
  email: z.email().max(254).transform((v) => v.toLowerCase()),
  address: z.object({
    fullName: z.string().trim().min(2).max(80),
    phone: z.string().regex(/^[6-9]\d{9}$/, 'enter a 10-digit mobile number'),
    line1: z.string().trim().min(5).max(160),
    line2: z.string().trim().max(160).optional(),
    city: z.string().trim().min(2).max(60),
    state: z.string().trim().min(2).max(60),
    pinCode: z.string().regex(/^[1-9]\d{5}$/, 'enter a valid 6-digit PIN code'),
  }),
  paymentMethod: z.enum(['RAZORPAY', 'COD']),
  couponCode: z.string().max(40).optional(),
  note: z.string().max(500).optional(),
  idempotencyKey: z.uuid(),
});

const codEnabled = () => process.env.COD_ENABLED !== 'false';

@Controller()
export class CommerceController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: PricingService,
    private readonly orders: OrdersService,
    private readonly razorpay: RazorpayService,
    private readonly sessions: SessionService,
  ) {}

  @Get('checkout/options')
  options() {
    return { razorpay: this.razorpay.enabled, cod: codEnabled() };
  }

  @Post('checkout/quote')
  @HttpCode(200)
  async quote(@Body() body: unknown, @Req() request: Request) {
    const { items, couponCode } = parse(quoteSchema, body);
    return PricingService.publicQuote(await this.pricing.quote(items, await this.sessions.owner(request), couponCode));
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('orders')
  async place(@Body() body: unknown, @Req() request: Request) {
    const input = parse(orderSchema, body);
    if (input.paymentMethod === 'COD' && !codEnabled()) throw new BadRequestException('Cash on delivery is not available');
    return this.orders.place(input, await this.sessions.owner(request));
  }

  @Post('payments/razorpay/verify')
  @HttpCode(200)
  async verify(@Body() body: unknown) {
    const p = parse(z.object({ orderId: z.string(), paymentId: z.string(), signature: z.string() }), body);
    if (!this.razorpay.checkoutSignatureValid(p.orderId, p.paymentId, p.signature)) throw new UnauthorizedException('Payment could not be verified');
    await this.orders.markPaid(p.orderId, p.paymentId);
    return { verified: true };
  }

  @SkipThrottle()
  @Post('payments/razorpay/webhook')
  @HttpCode(200)
  async webhook(@Req() request: RawBodyRequest<Request>, @Headers('x-razorpay-signature') signature = '', @Headers('x-razorpay-event-id') eventId = '') {
    if (!request.rawBody || !this.razorpay.webhookSignatureValid(request.rawBody, signature) || !eventId) throw new UnauthorizedException();
    const event = JSON.parse(request.rawBody.toString()) as { event: string; payload?: { payment?: { entity?: { id: string; order_id: string } } } };
    const key = { provider: 'razorpay', eventId };
    const seen = await this.prisma.webhookEvent.upsert({ where: { provider_eventId: key }, create: { ...key, type: event.event, payload: event as object }, update: {} });
    if (seen.processedAt) return { ok: true };

    const payment = event.payload?.payment?.entity;
    if (payment && event.event === 'payment.captured') await this.orders.markPaid(payment.order_id, payment.id);
    if (payment && event.event === 'payment.failed') {
      const record = await this.prisma.payment.findFirst({ where: { providerOrderId: payment.order_id }, include: { order: true } });
      if (record?.order.status === 'PENDING_PAYMENT') await this.orders.transition(record.orderId, 'PAYMENT_FAILED', {});
    }
    // Marked only after success, so a failed delivery is retried by the provider.
    await this.prisma.webhookEvent.update({ where: { id: seen.id }, data: { processedAt: new Date() } });
    return { ok: true };
  }

  /** Guest tracking needs both the order number and the email used. */
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Get('orders/track')
  async track(@Query() query: unknown) {
    const { number, email } = parse(z.object({ number: z.string().max(30), email: z.email() }), query);
    const order = await this.prisma.order.findUnique({ where: { number: number.trim().toUpperCase() }, include: viewInclude });
    if (!order || order.email !== email.toLowerCase()) throw new NotFoundException('We could not find that order');
    return toView(order);
  }

  @Get('account/orders')
  async mine(@Req() request: Request) {
    const user = await this.requireUser(request);
    return (await this.prisma.order.findMany({ where: { userId: user.id }, include: viewInclude, orderBy: { placedAt: 'desc' } })).map(toView);
  }

  @Post('account/orders/:number/:action')
  @HttpCode(204)
  async act(@Req() request: Request, @Param('number') number: string, @Param('action') action: string, @Body() body: unknown) {
    const user = await this.requireUser(request);
    const order = await this.prisma.order.findFirst({ where: { number, userId: user.id } });
    if (!order) throw new NotFoundException('Order not found');
    const { reason } = parse(z.object({ reason: z.string().trim().min(3).max(300) }), body);
    if (action === 'cancel') {
      if (!['PENDING_PAYMENT', 'PAYMENT_CONFIRMED', 'ARTWORK_REVIEW'].includes(order.status)) throw new BadRequestException('This order can no longer be cancelled online');
      await this.orders.transition(order.id, 'CANCELLED', { note: reason, actorId: user.id });
    } else if (action === 'return') {
      await this.orders.transition(order.id, 'RETURN_REQUESTED', { note: reason, actorId: user.id });
      const items = await this.prisma.orderItem.findMany({ where: { orderId: order.id }, select: { id: true } });
      await this.prisma.returnRequest.create({ data: { orderId: order.id, reason, itemIds: items.map((i) => i.id) } });
    } else throw new NotFoundException();
  }

  @Get('reviews/:productId')
  async reviews(@Param('productId') productId: string) {
    const reviews = await this.prisma.review.findMany({
      where: { productId: parse(objectId, productId), status: 'PUBLISHED' },
      include: { user: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: 20,
    });
    return reviews.map((r) => ({ rating: r.rating, title: r.title, body: r.body, name: r.user.name?.split(' ')[0] ?? 'Customer' }));
  }

  /** Only people who received the product may review it; reviews are moderated. */
  @Post('reviews')
  async review(@Req() request: Request, @Body() body: unknown) {
    const user = await this.requireUser(request);
    const input = parse(z.object({ productId: objectId, rating: z.number().int().min(1).max(5), body: z.string().trim().min(3).max(1000) }), body);
    const bought = await this.prisma.orderItem.findFirst({
      where: { order: { is: { userId: user.id, status: 'DELIVERED' } }, variant: { is: { productId: input.productId } } },
    });
    if (!bought) throw new BadRequestException('You can review a product once it has been delivered to you');
    const where = { productId_userId: { productId: input.productId, userId: user.id } };
    await this.prisma.review.upsert({ where, create: { ...input, userId: user.id }, update: { rating: input.rating, body: input.body, status: 'PENDING' } });
    return { submitted: true };
  }

  private async requireUser(request: Request) {
    const user = await this.sessions.user(request);
    if (!user) throw new UnauthorizedException('Sign in required');
    return user;
  }
}
