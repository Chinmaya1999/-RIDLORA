// Development check of the whole purchase flow against a running API. Creates and then removes its own records.
//   node --env-file=.env scripts/e2e-purchase.mjs
import assert from 'node:assert/strict';
import { randomUUID, randomBytes, scryptSync } from 'node:crypto';
import { PrismaClient } from '@prisma/client';

if (process.env.NODE_ENV === 'production') throw new Error('Never run this against production.');
const API = process.env.E2E_API ?? `http://localhost:${process.env.API_PORT ?? 4000}/api/v1`;
const prisma = new PrismaClient();
const stamp = Date.now();
const email = `e2e-${stamp}@example.com`;
const staffEmail = `e2e-staff-${stamp}@example.com`;

async function call(path, { body, cookie, method, raw, type, origin } = {}) {
  const response = await fetch(API + path, {
    method: method ?? (body || raw ? 'POST' : 'GET'),
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(raw ? { 'content-type': type } : {}), ...(cookie ? { cookie } : {}), ...(origin ? { origin } : {}) },
    body: raw ?? (body ? JSON.stringify(body) : undefined),
  });
  const text = await response.text();
  return { status: response.status, data: text.startsWith('{') || text.startsWith('[') ? JSON.parse(text) : text, cookie: response.headers.get('set-cookie')?.split(';')[0] };
}

const password = 'e2e-password-123';
let orderId;
let inventoryId;
let before;
const designIds = [];
try {
  const [product] = (await call('/products?brand=men&category=round-neck')).data;
  const detail = (await call(`/products/men/${product.slug}`)).data;
  const variant = detail.variants.find((v) => v.inStock);
  const record = await prisma.inventory.findFirstOrThrow({
    where: { sku: { is: { variant: { is: { productId: detail.id, colour: { is: { code: variant.colour } }, size: { is: { code: variant.size } } } } } } },
  });
  inventoryId = record.id;
  before = { onHand: record.onHand, reserved: record.reserved };

  const registered = await call('/auth/register', { body: { email, password, name: 'Test Buyer' } });
  assert.equal(registered.status, 201, JSON.stringify(registered.data));
  const buyer = registered.cookie;

  // Custom design: upload, save, and reject artwork outside the print area.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const upload = await call('/uploads', { raw: png, type: 'image/png', cookie: buyer });
  assert.equal(upload.status, 201, JSON.stringify(upload.data));
  assert.equal((await call('/uploads', { raw: Buffer.from('<svg/>'), type: 'image/png' })).status, 400);
  const layer = { id: 'a', type: 'text', xMm: 10, yMm: 10, widthMm: 100, heightMm: 30, text: 'E2E', fontFamily: 'Arial', fontSizeMm: 25, fill: '#F0EDE5', align: 'center' };
  const design = (xMm) => ({
    brand: 'men', slug: product.slug, colour: variant.colour, size: variant.size, name: 'E2E design', previewId: upload.data.id, printIds: [], originalIds: [],
    document: { version: 1, surfaces: [{ placement: 'FRONT_CENTRE', layers: [{ ...layer, xMm }] }] },
  });
  assert.equal((await call('/designs', { body: design(500), cookie: buyer })).status, 400, 'out-of-area artwork must be refused');
  const saved = await call('/designs', { body: design(10), cookie: buyer });
  assert.equal(saved.status, 201, JSON.stringify(saved.data));
  designIds.push(saved.data.id);

  const items = [{ brand: 'men', slug: product.slug, colour: variant.colour, size: variant.size, quantity: 2, designId: saved.data.id, price: 1 }];
  const quote = (await call('/checkout/quote', { body: { items } })).data;
  assert.equal(quote.subtotal, (product.price + 19900) * 2, 'server must price the order itself');

  const order = {
    items, email, paymentMethod: 'COD', idempotencyKey: randomUUID(),
    address: { fullName: 'Test Buyer', phone: '9000000000', line1: '1 Test Street', city: 'Bhubaneswar', state: 'Odisha', pinCode: '751001' },
  };
  assert.equal((await call('/orders', { body: order, origin: 'https://evil.example' })).status, 403, 'foreign origin must be refused');
  assert.equal((await call('/orders', { body: { ...order, paymentMethod: 'RAZORPAY', idempotencyKey: randomUUID() } })).status, 400, 'unconfigured payment must be refused');
  const placed = await call('/orders', { body: order, cookie: buyer });
  assert.equal(placed.status, 201, JSON.stringify(placed.data));
  const again = await call('/orders', { body: order, cookie: buyer });
  assert.equal(again.data.number, placed.data.number, 'double submit must not create a second order');
  orderId = (await prisma.order.findUniqueOrThrow({ where: { number: placed.data.number } })).id;
  assert.equal((await prisma.inventory.findUniqueOrThrow({ where: { id: inventoryId } })).reserved, before.reserved + 2);

  assert.equal((await call(`/orders/track?number=${placed.data.number}&email=someone@else.com`)).status, 404);
  const tracked = (await call(`/orders/track?number=${placed.data.number}&email=${email}`)).data;
  assert.equal(tracked.status, 'ARTWORK_REVIEW');

  // Staff side.
  assert.equal((await call('/admin/orders')).status, 401);
  assert.equal((await call('/admin/orders', { cookie: buyer })).status, 403);
  const role = await prisma.role.findUniqueOrThrow({ where: { code: 'SUPER_ADMIN' } });
  const salt = randomBytes(16).toString('hex');
  await prisma.user.create({ data: { email: staffEmail, roleId: role.id, passwordHash: `scrypt:${salt}:${scryptSync(password, salt, 64).toString('hex')}` } });
  const staff = (await call('/auth/login', { body: { email: staffEmail, password } })).cookie;

  const step = async (body, expected = 204) => {
    const result = await call(`/admin/orders/${orderId}/status`, { body, cookie: staff });
    assert.equal(result.status, expected, `${body.status}: ${JSON.stringify(result.data)}`);
  };
  await step({ status: 'SHIPPED', courier: 'x', awb: 'y' }, 400);
  await step({ status: 'ARTWORK_APPROVED' }, 400);
  assert.equal((await call(`/admin/designs/${saved.data.id}/review`, { body: { approve: true }, cookie: staff })).status, 204);
  for (const status of ['ARTWORK_APPROVED', 'PRODUCTION', 'QUALITY_CHECK', 'PACKED']) await step({ status });
  await step({ status: 'SHIPPED', courier: 'Test Courier', awb: `E2E${stamp}` });
  await step({ status: 'DELIVERED' });
  const after = await prisma.inventory.findUniqueOrThrow({ where: { id: inventoryId } });
  assert.deepEqual({ onHand: after.onHand, reserved: after.reserved }, { onHand: before.onHand - 2, reserved: before.reserved });
  const detailView = await call(`/admin/orders/${orderId}`, { cookie: staff });
  assert.equal(detailView.status, 200);
  assert.equal((await call('/admin/summary', { cookie: staff })).status, 200);
  assert.equal((await call('/admin/products', { cookie: staff })).status, 200);
  assert.equal((await call('/account/orders', { cookie: buyer })).data.length, 1);
  console.log('PASS: design, pricing, ordering, stock, tracking, permissions and fulfilment all behaved.');
} finally {
  // Remove everything this run created.
  const users = await prisma.user.findMany({ where: { email: { in: [email, staffEmail] } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const numbers = [];
  if (orderId) {
    numbers.push((await prisma.order.findUniqueOrThrow({ where: { id: orderId } })).number);
    for (const model of ['orderItem', 'orderStatusHistory', 'payment', 'shipment', 'couponRedemption']) await prisma[model].deleteMany({ where: { orderId } });
    await prisma.order.delete({ where: { id: orderId } });
    await prisma.stockMovement.deleteMany({ where: { reference: { in: numbers } } });
  }
  if (inventoryId && before) await prisma.inventory.update({ where: { id: inventoryId }, data: before });
  const assets = await prisma.uploadedAsset.findMany({ where: { userId: { in: userIds } } });
  await prisma.fileBlob.deleteMany({ where: { key: { in: assets.map((a) => a.storageKey) } } });
  await prisma.uploadedAsset.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.designLayer.deleteMany({ where: { designId: { in: designIds } } });
  await prisma.customDesign.deleteMany({ where: { id: { in: designIds } } });
  await prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
  await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
}
