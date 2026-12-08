# Sitemap

Planned routes. Built so far: `/`, `/men`, `/women`, their category and product pages, `/styleguide`, admin `/`.

## Storefront
- `/` brand choice, campaigns, new arrivals, best sellers, design-your-own, featured, reviews, gallery, newsletter
- `/men` · `/men/round-neck` · `/men/polo` · `/men/pullover-hoodies` · `/men/zip-hoodies` · `/men/product/[slug]` · `/men/story`
- `/women` and the same children
- `/new-arrivals` · `/best-sellers` · `/search`
- `/design` (brand → product → colour → size) · `/design/editor/[designId]`
- `/designs` · `/designs/[category]` · `/designs/item/[slug]`
- `/cart` · `/checkout` · `/order/[number]/confirmation` · `/track`
- `/login` · `/register`
- `/account` → `profile`, `addresses`, `orders`, `orders/[number]`, `designs`, `wishlist`, `returns`, `payments`, `notifications`
- `/about` · `/contact` · `/size-guide` · `/shipping` · `/returns-policy` · `/privacy` · `/terms`

## Admin
The admin is a separate app; in production it is served under `/admin` (set `basePath` at deployment).

- Overview
- Brands: logo, banners, colours, categories, stories
- Products · Inventory · Stock movements
- Designs: review queue, template library, categories, print areas, charges
- Orders · Payments · Refunds · Returns · Shipping
- Customers · Reviews
- Marketing: coupons, banners, collections, newsletter
- Reports · Staff and roles · Audit log · Settings
