# Security

No website can be proven unhackable. This lists what is protected, how to test it, and what is still open.

## In place
- Passwords hashed with scrypt; weak passwords refused at sign-up.
- Login locks for 15 minutes after 8 wrong tries on one account, whatever the sender's address.
- Session cookies are httpOnly, SameSite and (in production) Secure. Staff sessions last 12 hours, customers 30 days.
- Every admin action needs a named permission; anything undeclared is denied.
- Writes from other websites are refused (Origin check).
- Uploads and custom designs can be used only by the account or browser that made them.
- Prices, discounts and totals are calculated on the server. Payment messages must carry a valid signature.
- Upload volume, cash-on-delivery open orders (3 per email or phone) and coupon use are capped.
- Content-Security-Policy, HSTS (production), no framing, no MIME sniffing.

## Test
    npm test                  # rules, without a server
    npm run security:check    # attacks the running shop; changes no data

## Before going live
1. Change the MongoDB password and allow only your server's address in Atlas.
2. Reset the admin password: `npm run admin:create -- admin@ridlora.local`.
3. Serve over HTTPS with `NODE_ENV=production`. The public proxy must append the visitor's address to `X-Forwarded-For`.
4. Keep the API port private (the Docker setup does).
5. Turn on Atlas backups and add a CDN or firewall (for example Cloudflare) against flooding.

## Still open
- No second login step (2FA) for staff.
- No email verification, password reset or phone OTP.
- Limits are kept in memory: they reset on restart and are per API instance.
- The login lock can be used to keep a known account locked out for a while.
- Sign-up says when an email is already registered.
- `npm audit` reports flaws in build and test tools (Prisma CLI, Vitest). No fix was applied that keeps the project working.
- The content policy allows inline scripts, which Next.js needs without per-request nonces.
- Not reviewed by an independent tester. Get a penetration test before handling real payments.
