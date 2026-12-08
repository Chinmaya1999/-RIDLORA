# Admin guide

Open `/admin` (locally http://localhost:3000/admin). Create your account first:

```bash
npm run admin:create -- you@example.com          # full access
npm run admin:create -- staff@example.com ORDER_MANAGER
```
The password is printed once. Running it again for the same email resets the password.

## Roles
SUPER_ADMIN (everything), PRODUCT_MANAGER, ORDER_MANAGER, DESIGN_MANAGER, MARKETING_MANAGER. Pages a role cannot use are hidden, and the server refuses them.

## Daily work
- **Orders:** open an order and press the next status. Shipping asks for courier and tracking number.
- **Custom orders:** download the files and job sheet, then Approve artwork before moving to Artwork Approved.
- **Cash on delivery:** marked paid when you set Delivered.
- **Cancel and refund:** Cancelled releases stock. For a paid order choose Refund Processing, then Refund. Online payments are refunded through Razorpay; for cash you must return the money yourself and confirm.
- **Returns:** Return Requested → Returned (stock goes back) → Refund Processing → Refund.
- **Products:** New product creates a draft in five colours with zero stock. Enter stock, then set ACTIVE. Prices include GST.
- **Marketing:** coupons, review moderation, subscriber list.

## Product photos

- A new product needs at least 2 photos (up to 20). A product also needs 2 before it can be published.
- Use PNG or JPEG, each side between 400 and 6000 pixels. The browser shrinks large photos to 2000 pixels before upload.
- Choose a colour for each photo. Photos with no colour are shown for colours that have none of their own.
- On the Products page, open **Photos** to add more, set the main photo or remove one.

## Not in the admin yet
Uploading videos, editing banners, brand stories and print areas, courier labels, full GST tax invoices, staff management screens.
