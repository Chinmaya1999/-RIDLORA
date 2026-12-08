import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { hmac, safeEqual } from '../common/crypto';

@Injectable()
export class RazorpayService {
  get keyId() {
    return process.env.RAZORPAY_KEY_ID || undefined;
  }

  /** Online payment is offered only when it can actually be verified. */
  get enabled(): boolean {
    return !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_WEBHOOK_SECRET);
  }

  private async call<T>(path: string, body: object): Promise<T> {
    const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
    const response = await fetch(`https://api.razorpay.com/v1${path}`, {
      method: 'POST',
      headers: { authorization: `Basic ${auth}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new ServiceUnavailableException('The payment provider could not process the request');
    return (await response.json()) as T;
  }

  createOrder(amount: number, receipt: string) {
    return this.call<{ id: string }>('/orders', { amount, currency: 'INR', receipt });
  }

  refund(paymentId: string, amount: number) {
    return this.call<{ id: string }>(`/payments/${encodeURIComponent(paymentId)}/refund`, { amount });
  }

  checkoutSignatureValid(orderId: string, paymentId: string, signature: string): boolean {
    return this.enabled && safeEqual(hmac(process.env.RAZORPAY_KEY_SECRET!, `${orderId}|${paymentId}`), signature);
  }

  webhookSignatureValid(rawBody: Buffer, signature: string): boolean {
    return this.enabled && safeEqual(hmac(process.env.RAZORPAY_WEBHOOK_SECRET!, rawBody), signature);
  }
}
