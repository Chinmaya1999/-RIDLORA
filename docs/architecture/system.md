# System architecture

```
 Browser ──► CDN ──► storefront (Next.js, SSR)  ──┐
 Staff   ──────────► admin (Next.js)             ──┼──► api (NestJS, REST /api/v1) ──► MongoDB Atlas
                                                   │          │  ├──► Redis (cache, queues)
 Browser ──► presigned upload ──► S3 / R2 ◄────────┘          │  └──► worker (exports, email, images)
                                                              └──► Razorpay · Shiprocket · Resend · SMS · Google
 Razorpay / Shiprocket ──► webhooks ──► api
```

Today only the storefront shell, admin shell, API health check and database exist. The rest is the target.

## Decisions

| Topic | Decision | Reason |
|---|---|---|
| Database | MongoDB Atlas + Prisma 6, replacing the brief's PostgreSQL | Follows the connection string supplied. Prisma 6 supports MongoDB. |
| Authentication | Owned by the API (short-lived access token, rotating refresh token in an httpOnly cookie). Auth.js is not used. | One authority for storefront and admin. |
| Business logic | Only in the API. Web apps never touch the database. | Prices, stock and permissions are enforced in one place. |
| Brands | One catalogue, `brandId` on products, categories, templates, designs and order items | Independent storefronts and reports with a shared cart. |
| Money | Integer paise | No floating-point rounding. |
| Editor | 2D canvas (Fabric.js); geometry stored in millimetres | Works on mobile; production export is independent of the mockup. |
| Exports | Print-ready files rendered server-side by the worker from the saved document | A browser screenshot is not a manufacturing file. |
| Monorepo | npm workspaces | No extra tooling needed at this size. |

## Backend modules

auth · users · brands · catalogue · inventory · media · designs · templates · cart · pricing · checkout · payments · orders · shipping · returns · coupons · reviews · notifications · reports · staff · audit

## Critical flows

**Checkout.** The client sends variant ids, design ids and quantities, never prices. In one transaction the API reprices, validates the coupon, reserves stock (conditional update so `reserved` cannot exceed `onHand`), writes the order with item snapshots and creates the Razorpay order. An idempotency key stops double submission. Reservations expire if payment does not arrive.

**Payment confirmation.** Verify the checkout signature, and treat the signed webhook as the source of truth. `WebhookEvent (provider, eventId)` is unique, so redelivery is harmless.

**Custom artwork.** Upload via presigned URL to a private bucket → worker checks real file type, size and pixel dimensions, sanitises SVG, strips metadata → design saved as JSON → ordering locks the design and snapshots it → review → export → production package (original, JSON, print PNG, mockups, garment, placement, notes).

## Security baseline

In place: security headers, CORS allow-list, rate limiting, boot-time environment validation, secrets in `.env` only, database validators for stock and quantities.

Required as features arrive: argon2id password hashing, request validation on every endpoint, role guards, CSRF defence for cookie-authenticated writes, upload validation, signature verification, audit logging, storefront content security policy, Redis-backed rate limits.

## Performance and SEO

Server rendering and caching with tag revalidation for catalogue pages; AVIF/WebP from a CDN; lazy loading; editor code loaded only on editor routes; reduced-motion support. Per-brand metadata, canonical URLs, sitemaps and Product structured data.
