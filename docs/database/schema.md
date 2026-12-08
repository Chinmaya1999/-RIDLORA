# Database

MongoDB (`RIDLORA` database) through Prisma. Source of truth: `packages/database/prisma/schema.prisma`.

## Collections
| Area | Models |
|---|---|
| Identity | User, Role, Permission, RolePermission, Session, OtpChallenge, Address |
| Catalogue | Brand, BrandAsset, Category, Product, ProductVariant, Colour, Size, ProductImage, ProductVideo |
| Stock | Sku, Inventory, StockMovement |
| Customisation | PrintArea, DesignCategory, DesignTemplate, CustomDesign, DesignLayer, UploadedAsset |
| Commerce | Cart, CartItem, Order, OrderItem, OrderStatusHistory, Payment, Refund, ReturnRequest, Shipment, WebhookEvent, Counter, FileBlob |
| Engagement | Coupon, CouponRedemption, Review, Wishlist, NewsletterSubscriber, Notification, AuditLog |

## Key relations
```
Brand ─< Category ─< Product ─< ProductVariant ─ Sku ─ Inventory ─< StockMovement
Product ─< PrintArea            Colour, Size ─< ProductVariant
User ─< CustomDesign ─< DesignLayer, UploadedAsset
Cart ─< CartItem >─ ProductVariant, CustomDesign?
Order ─< OrderItem >─ Brand, ProductVariant, CustomDesign?
Order ─< Payment ─< Refund ;  Order ─< Shipment, ReturnRequest, OrderStatusHistory
```

## Rules
- Money is integer paise.
- Order items snapshot name, SKU, price, tax and design; orders snapshot the address.
- `OrderItem.brandId` and `placedAt` drive brand-wise reporting, including mixed-brand orders.
- Colours are an enum of the five official colours.
- Guest carts and designs store only a hash of the guest token.

## Constraints and changes
MongoDB has no foreign keys or migration files. Prisma emulates relation behaviour in the application, so write through Prisma. `scripts/apply-constraints.mjs` adds what the schema cannot express: partial unique indexes (email, phone, provider ids), TTL expiry, and validators (stock never negative, reserved ≤ on hand, positive quantities, ratings 1–5).

- Apply changes with `npm run db:push`, which runs both steps. Re-run verified.
- Data backfills belong in versioned scripts under `packages/database/scripts/`, tested on a copy first.
- `{ field: null }` does not match a field that was never written; also test `isSet: false`.
- Fields covered by partial unique indexes must be left unset when empty; query them with `findFirst`.
- Use separate databases for development and production.

## Seed
`npm run db:seed` creates brands, categories, colours, sizes, roles, permissions and design categories. No products, users or orders.

`npm run db:sample` adds 8 invented products flagged `isSample` for development; `npm run db:sample:remove` deletes them. It refuses to run in production.

`ProductImage.isConcept` marks AI-generated or mock-up pictures; the shop shows a notice under them.
