// Attacks the running shop and reports what got through. Changes no data.
//   npm run security:check                      (local)
//   SHOP=https://your-domain npm run security:check
const SHOP = (process.env.SHOP ?? 'http://localhost:3000').replace(/\/$/, '');
const API = `${SHOP}/api/v1`;
const id = '0'.repeat(24);
let failed = 0;

const call = (path, { method = 'GET', body, headers = {}, raw } = {}) =>
  fetch(`${API}${path}`, {
    method,
    headers: { origin: SHOP, ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
    body: raw ?? (body ? JSON.stringify(body) : undefined),
  });
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  → ${detail}`}`);
};
const expect = async (name, wanted, path, options) => {
  const { status } = await call(path, options);
  check(name, [wanted].flat().includes(status), `got ${status}`);
};

const admin = [
  ['GET', '/admin/summary'], ['GET', '/admin/orders'], ['GET', `/admin/orders/${id}`], ['GET', '/admin/products'],
  ['GET', '/admin/customers'], ['GET', '/admin/coupons'], ['GET', '/admin/reviews'], ['GET', '/admin/subscribers'],
  ['POST', '/admin/products'], ['PATCH', `/admin/products/${id}`], ['POST', `/admin/orders/${id}/status`],
  ['POST', `/admin/orders/${id}/refund`], ['PATCH', `/admin/inventory/${id}`], ['POST', '/admin/coupons'],
  ['DELETE', `/admin/photos/${id}`], ['POST', `/admin/designs/${id}/review`],
];
const open = [];
for (const [method, path] of admin) {
  for (const cookie of ['', 'sid=forged-session-value']) {
    const { status } = await call(path, { method, headers: cookie ? { cookie } : {} });
    if (status !== 401) open.push(`${method} ${path} ${status}`);
  }
}
check(`${admin.length} admin actions refuse strangers and forged sessions`, !open.length, open.join(', '));

await expect('another website cannot send requests as you', 403, '/newsletter', { method: 'POST', body: { email: 'a@b.co' }, headers: { origin: 'https://evil.example' } });
await expect('database query injection in login is rejected', 400, '/auth/login', { method: 'POST', body: { email: { $ne: null }, password: { $ne: null } } });
await expect('forged payment webhook is rejected', 401, '/payments/razorpay/webhook', { method: 'POST', body: { event: 'payment.captured' }, headers: { 'x-razorpay-signature': 'fake', 'x-razorpay-event-id': 'x' } });
await expect('forged payment confirmation is rejected', 401, '/payments/razorpay/verify', { method: 'POST', body: { orderId: 'o', paymentId: 'p', signature: 'fake' } });
await expect('order history needs sign-in', 401, '/account/orders');
await expect('order tracking needs the matching email', 404, '/orders/track?number=RM000000000000&email=a@b.co');
await expect('script file posing as an image is refused', 400, '/uploads', { method: 'POST', raw: Buffer.from('<svg onload=alert(1)></svg>'), headers: { 'content-type': 'image/png' } });
await expect('guessed file address finds nothing', 404, '/files/..%2F..%2F.env');
await expect('oversized request is refused', 413, '/auth/login', { method: 'POST', body: { email: 'a@b.co', password: 'x'.repeat(300_000) } });
await expect('weak password cannot register', 400, '/auth/register', { method: 'POST', body: { email: 'probe@example.invalid', password: 'password1', name: 'Probe' } });

// Password guessing while pretending to be a different computer each time.
const email = `probe-${Date.now()}@example.invalid`;
const statuses = [];
for (let i = 1; i <= 12; i++) {
  statuses.push((await call('/auth/login', { method: 'POST', body: { email, password: `wrong-guess-${i}` }, headers: { 'x-forwarded-for': `10.1.1.${i}` } })).status);
}
check('password guessing is locked out after 8 tries', statuses.slice(0, 8).every((s) => s === 401) && statuses.slice(8).every((s) => s === 429), statuses.join(' '));

const headers = (await fetch(SHOP)).headers;
for (const name of ['content-security-policy', 'x-frame-options', 'x-content-type-options', 'referrer-policy']) {
  check(`browser protection: ${name}`, headers.has(name), 'missing');
}

console.log(failed ? `\n${failed} check(s) failed.` : '\nAll checks passed. This covers known attacks only; it cannot prove a site is unhackable.');
process.exit(failed ? 1 : 0);
