import { describe, expect, it } from 'vitest';
import { hashPassword, hmac, safeEqual, verifyPassword } from '../src/common/crypto';
import { RazorpayService } from '../src/commerce/razorpay.service';
import { imageInfo } from '../src/designs/image-info';

describe('passwords', () => {
  it('verifies only the right password and salts each hash', async () => {
    const hash = await hashPassword('correct horse');
    expect(await verifyPassword('correct horse', hash)).toBe(true);
    expect(await verifyPassword('wrong', hash)).toBe(false);
    expect(await hashPassword('correct horse')).not.toBe(hash);
  });
});

describe('payment signatures', () => {
  it('rejects everything when Razorpay is not configured', () => {
    delete process.env.RAZORPAY_KEY_SECRET;
    expect(new RazorpayService().checkoutSignatureValid('o', 'p', 'x')).toBe(false);
  });
  it('accepts only a correct HMAC', () => {
    Object.assign(process.env, { RAZORPAY_KEY_ID: 'id', RAZORPAY_KEY_SECRET: 's', RAZORPAY_WEBHOOK_SECRET: 'w' });
    const service = new RazorpayService();
    expect(service.checkoutSignatureValid('o', 'p', hmac('s', 'o|p'))).toBe(true);
    expect(service.checkoutSignatureValid('o', 'p2', hmac('s', 'o|p'))).toBe(false);
    expect(service.webhookSignatureValid(Buffer.from('{}'), hmac('w', '{}'))).toBe(true);
    expect(safeEqual('a', 'ab')).toBe(false);
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
  });
});

describe('uploads', () => {
  it('judges a file by its bytes', () => {
    const png = Buffer.alloc(32);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    png.writeUInt32BE(640, 16);
    png.writeUInt32BE(480, 20);
    expect(imageInfo(png)).toEqual({ mime: 'image/png', width: 640, height: 480 });
    expect(imageInfo(Buffer.from('<svg onload=alert(1)></svg>'))).toBeNull();
  });
});
