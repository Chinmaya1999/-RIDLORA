# RIDLORA × MORVIKAFASHION

One commerce platform, two independent fashion storefronts.

**Status:** Shopping (cash on delivery), Design Studio, accounts and admin work locally with sample products. Not deployed; online payment needs Razorpay keys. See [status](docs/architecture/roadmap.md) and the [admin guide](docs/admin/guide.md). See [the roadmap](docs/architecture/roadmap.md).

## Run it

```bash
npm install
cp .env.example .env        # set DATABASE_URL (skip if .env already exists)
npm run build               # also generates the Prisma client
npm run db:push             # collections, indexes, validators
npm run db:seed             # reference data only
npm run db:sample           # optional development products (db:sample:remove deletes them)

npm run dev                 # all three at once; Ctrl+C stops them

# or one per terminal (run `npm run build:packages` first):
npm run dev:api             # http://localhost:4000/api/v1/health
npm run dev:storefront      # http://localhost:3000  (design system at /styleguide)
npm run dev:admin           # http://localhost:3001/admin (also at :3000/admin)
npm run admin:create -- you@example.com   # staff login
node --env-file=.env scripts/e2e-purchase.mjs   # purchase-flow test, API must be running
```

`dev:api` restarts when compiled files change; re-run it after editing API source.

`npm run verify` runs lint, type checks, tests and a production build.

If this folder is on a FAT32/exFAT drive, run `npm run clean:appledouble` when a tool trips over `._*` files.

## Logos and mockups

Master logos are in `brand-assets/` and are never edited. `npm run mockups` rebuilds `apps/storefront/public/brand` and `public/products` from them. These images are computer renders, not photographs; replace them with real product photography before selling.

`npm run db:photos` attaches the lookbook photos in `brand-assets/catalogue` to sample products that have no photos. They are AI-generated concepts and the shop labels them so. `scripts/prepare-photos.mjs` rebuilds them from `brand-assets/lookbook`.

## Layout

| Path | Contents |
|---|---|
| `apps/storefront` | Customer site (Next.js) |
| `apps/admin` | Admin application (Next.js) |
| `apps/api` | REST API (NestJS) |
| `packages/database` | Prisma schema, constraints, seed |
| `packages/shared` | Colours, money, order workflow, permissions |
| `packages/types` | Shared types |
| `packages/design-engine` | Design document format, print geometry, DPI |
| `packages/ui` | Design tokens and components |
| `packages/config` | TypeScript presets |
| `infrastructure/docker` | Local MongoDB and Redis |

## Documentation

[Architecture](docs/architecture/system.md) · [Sitemap](docs/architecture/sitemap.md) · [Design system](docs/architecture/design-system.md) · [Roadmap](docs/architecture/roadmap.md) · [Database](docs/database/schema.md) · [Admin guide](docs/admin/guide.md) · [API](docs/api/README.md) · [Environment and deployment](docs/deployment/README.md)
