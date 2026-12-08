# API

Base path `/api/v1`. Rate limit 120 requests per minute per client.

## `GET /health`
`200 {"status":"ok","database":"up"}`, or `503` with `"status":"degraded"` when the database is unreachable.

## `GET /products`
Query (all optional): `brand` (men|women), `category` (slug), `colour` (colour code), `featured=true`, `sort` (newest|price-asc|price-desc), `limit` (1-60). Returns `ProductCard[]`, prices in paise. Limit 1200/min.

## `GET /products/:brand/:slug`
Returns `ProductDetail` with per-colour, per-size availability (no stock counts), or `404`.

## `POST /newsletter`
Body `{"email":"..."}`. `204` on success, `400` if invalid. Limit 20/min, currently shared by all storefront visitors because the storefront server makes the call.

Only active products are returned; sample products are hidden when `NODE_ENV=production`.

## Accounts
`POST /auth/register` · `POST /auth/login` · `POST /auth/logout` · `GET /auth/me`. Session is an httpOnly cookie. Writes from origins outside CORS_ORIGINS are refused.

## Checkout and orders
`GET /checkout/options` · `POST /checkout/quote` · `POST /orders` (idempotencyKey required) · `GET /orders/track?number&email` · `POST /payments/razorpay/verify` · `POST /payments/razorpay/webhook` · `GET /account/orders` · `POST /account/orders/:number/cancel|return` · `GET /reviews/:productId` · `POST /reviews`

## Designs
`POST /uploads` (raw PNG/JPEG, 12 MB) · `GET /files/:key` · `POST /designs` · `GET /account/designs`

## Admin (permission required)
`GET /admin/summary|orders|orders/:id|products|coupons|reviews|customers|subscribers` · `POST /admin/orders/:id/status|refund` · `POST /admin/designs/:id/review` · `POST /admin/products|coupons` · `PATCH /admin/products/:id|inventory/:id|coupons/:id|reviews/:id`

## Product photos

| Method and path | Use |
|---|---|
| GET `/api/v1/media/:key` | Public product photo |
| POST `/api/v1/admin/images` | Staff: upload one raw PNG or JPEG |
| POST `/api/v1/admin/products/:id/photos` | Staff: attach uploaded photos |
| POST `/api/v1/admin/photos/:id/first` | Staff: make main photo |
| DELETE `/api/v1/admin/photos/:id` | Staff: remove; a published product keeps at least 2 |

Creating a product requires `photos` (2 to 20).
