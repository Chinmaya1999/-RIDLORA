# Deployment

**The site is not deployed.** The Docker files here have not been run (Docker is not installed on the development machine); expect to test and adjust them.

## Before going live
1. Rotate the database password that was shared in chat. Create a separate production database and user, restrict network access, enable backups.
2. Replace sample products: production hides every product flagged sample, so the shop is empty until real ones are added in the admin.
3. Replace rendered mockups and add real photography.
4. Complete the draft policy pages, business details and GSTIN; confirm GST rates, shipping charges and print sizes.
5. Add Razorpay live keys and register the webhook `https://YOUR-DOMAIN/api/v1/payments/razorpay/webhook` for `payment.captured` and `payment.failed`.
6. Create the first staff account: `npm run admin:create -- you@example.com`.

## One server with Docker
Point your domain at a Linux server with Docker, then in `.env` set `DATABASE_URL`, `SITE_URL=https://your-domain`, `CORS_ORIGINS=https://your-domain`.

```bash
docker compose --env-file .env -f infrastructure/docker/compose.prod.yml up -d --build
```

Put a TLS reverse proxy (for example Caddy or nginx) in front of port 3000 and allow request bodies of at least 12 MB. The admin is served at `/admin`.

Run once against the production database: `npm run db:push` and `npm run db:seed`.

## Environment variables
| Variable | Used by | Purpose |
|---|---|---|
| DATABASE_URL | api | MongoDB replica set |
| CORS_ORIGINS | api | Allowed browser origins; writes from others are refused |
| RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET | api | Online payment appears only when all three are set |
| COD_ENABLED | api | `false` turns cash on delivery off |
| API_URL, ADMIN_URL | storefront | Proxy destinations (fixed at build time) |
| SITE_URL, ALLOW_INDEXING | storefront | Canonical URLs; `true` lets search engines in |

## Backup and recovery
Enable Atlas continuous or daily backups and rehearse a restore before launch. Uploaded artwork is stored in the database, so it is covered, but move it to S3 or R2 as volume grows.

## Not done
AWS-specific infrastructure, CI/CD, monitoring (Sentry), Redis.
