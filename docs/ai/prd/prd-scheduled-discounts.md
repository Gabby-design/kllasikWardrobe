---
doc: PRD
feature: scheduled-discounts
status: approved
created_at: "2026-12-03"
---

# PRD: Scheduled Discounts (Per-Product & All-Products)

## 1. Introduction / Overview

Klasik Wardrobe currently supports static product pricing managed through the Admin Dashboard and stored in Upstash Redis (`klasik:products_v2`). There is no built-in way to run timed promotions, flash sales, or temporary markdowns without manually editing and reverting prices.

This feature introduces a **Scheduled Discount System** in the `/admin` dashboard that allows the store owner to configure percentage (`%`) or fixed (`₦`) discounts targeting either:
- **A particular product** (single-product discount), or
- **The entire catalog** (All-Products storewide discount),

with explicit **start date + start time** and **end date + end time** scheduling in **Africa/Lagos (WAT, UTC+1)**. Storefront pricing, sale badges, countdown timers, cart totals, and server-side checkout verification will automatically reflect active schedules and revert cleanly upon expiration.

## 2. Goals

- Allow the owner to launch, edit, pause, or clear a single-product or All-Products scheduled discount from `/admin` in under 30 seconds without code changes or redeploys.
- Enforce exact start and end timestamps (`date` + `hour:minute`) in `Africa/Lagos` (`UTC+1`) consistently across admin inputs, storefront display, and server checkout.
- Guarantee pricing integrity by resolving active discounts and recalculating order totals server-side at checkout time (`submitManualOrder` and `checkoutAction`).
- Drive storefront conversion and urgency through clear strikethrough original prices, sale badges, live countdown timers, and a storewide sale banner.

## 3. User Stories

- **Store Owner (All-Products Sale):** As the store owner, I want to set an All-Products discount (e.g., 20% off or ₦5,000 off) with a start day/time and end day/time in `/admin` so that a weekend or holiday sale starts and ends automatically.
- **Store Owner (Single-Product Markdown):** As the store owner, I want to set a scheduled discount on a specific product inside its create/edit modal in `/admin` so I can promote or clear individual pieces without affecting the rest of the catalog.
- **Store Owner (Override Control):** As the store owner, when a product has its own active discount during an All-Products sale, I want the product-specific discount to override the storewide discount so I keep exact price control on featured items.
- **Store Owner (Immediate Stop):** As the store owner, I want an active toggle and clear button on both storewide and product discounts so I can end or pause a promotion early at any moment.
- **Customer (Storefront Clarity):** As a shopper, I want to see the original price crossed out, the live discounted price, the discount badge (`-20%` or `-₦5,000`), a countdown timer showing when the offer ends, and a top banner during storewide sales.
- **Customer & Store (Accurate Checkout):** As a shopper and store owner, I want cart and checkout totals to re-check live prices at checkout time so expired discounts are never charged improperly and newly started discounts apply automatically.

## 4. Features / Tasks

- **Discount Data & Pricing Engine (`DP`)**:
  - `DP01`: Define the per-product discount schema (`product.discount`: `{ active, type, value, startsAt, endsAt }`) on records in `klasik:products_v2` and a storewide catalog discount record (`klasik:store_discount_v1`: `{ active, type, value, startsAt, endsAt, bannerText }`) in `src/lib/db.js`.
  - `DP02`: Add `Africa/Lagos` (`UTC+1`) timestamp normalization and formatting utilities so admin date and hour/minute inputs convert deterministically to `+01:00` ISO strings regardless of server or browser timezone.
  - `DP03`: Implement a shared pure pricing function `getEffectivePrice(product, storeDiscount, now)` that checks `active` and `startsAt <= now <= endsAt`, gives product-specific active discounts precedence over active storewide discounts, prevents negative prices, and returns `{ originalPrice, finalPrice, discountAmount, percentOff, isDiscounted, source, endsAt }`.
  - `DP04`: Include active storewide discount metadata alongside products in `/api/products` and server-rendered storefront pages (`/`, `/catalog`, `/product/[id]`) with cache revalidation when admin updates discounts.

- **Admin Discount Control (`AD`)**:
  - `AD01`: Add a dedicated **Catalog Discount Control** panel in `/admin` (`src/components/admin/AdminDashboard.jsx`) to create, update, enable/disable, preview, and clear an All-Products scheduled discount with discount type (`%` or `₦`), value, start date, start time, end date, end time (`Africa/Lagos`), and optional banner headline.
  - `AD02`: Add a collapsible **Scheduled Product Discount** section to the Admin product create and edit modals for setting, toggling, previewing, and clearing a single-product scheduled discount with start/end date and time pickers.
  - `AD03`: Enforce validation in admin server actions and API routes (authenticated admin session required, numeric `value > 0`, percentage bounds `1–99%`, fixed discount `< price`, and `endsAt > startsAt`).
  - `AD04`: Display discount status indicators (`Scheduled`, `Active`, `Expired`, `Off`) and scheduled window details in the `/admin` catalog management view and storewide control panel.

- **Storefront & Countdown UI (`SF`)**:
  - `SF01`: Update product cards (`src/components/ProductGrid.jsx`), `QuickViewModal.jsx`, `ProductPageClient.jsx`, and `ShopTheLook.jsx` to show the strikethrough original price, discounted `₦` price, and discount badge (`-X%` or `-₦X`) whenever a discount is active.
  - `SF02`: Build a reusable live countdown timer component displaying time remaining (`DDd HHh MMm SSs` or compact `HH:MM:SS`) until `endsAt`, automatically reverting the displayed price when the timer reaches zero.
  - `SF03`: Render a storewide sale announcement banner on the storefront when an All-Products discount is active, displaying the discount summary and live countdown timer.

- **Cart & Server-Authoritative Checkout (`CK`)**:
  - `CK01`: Update `CartDrawer.jsx` and `/checkout` to display live effective unit prices, strikethrough original prices, and recalculated subtotals from current catalog/storewide discount state rather than stale `localStorage` prices.
  - `CK02`: Update `submitManualOrder` (`app/actions/checkout.js`) and `checkoutAction` (`app/actions/paystack.js`) to load authoritative products and storewide discount from Upstash Redis on the server, recompute line-item `finalPrice`, free-shipping threshold, and `totalAmount` at checkout time, and return a clear notice if a price changed due to an expired or newly started discount.
  - `CK03`: Ensure Paystack initialization metadata, Supabase `orders` records, and order confirmation emails store and display the server-verified discounted unit prices and total.

## 5. Non-Goals (Out of Scope)

- Customer-entered promo or coupon codes at checkout.
- Category-only, collection-only, or multi-select subset discount rules (scope is strictly single product or all products).
- Stacking or combining multiple discounts on the same product.
- Recurring weekly/monthly automated schedules (each promotion uses one explicit start date+time and end date+time window).
- Historical campaign analytics or conversion attribution reporting.

## 6. Design Considerations

- Match existing Klasik Wardrobe styling (`#7C3AED` / `#6D28D9` / `#EDE9FE` primary purple accents, `#F7F7F8` surface, `#FFFFFF` `rounded-3xl` cards, zero emojis).
- Admin date and time inputs must explicitly display `WAT (Africa/Lagos, UTC+1)` labels so the owner always knows exact start and end hours.
- Storefront discount badges and countdown timers should remain compact on 2-column mobile product cards so garment imagery and titles stay legible.

## 7. Technical Considerations

- Upstash Redis (`klasik:products_v2` and new `klasik:store_discount_v1`) remains the single authoritative source for catalog pricing and schedules.
- All admin mutations must call `revalidatePath` for `/`, `/catalog`, `/product/[id]`, and `/admin` so SSR/ISR caches reflect discount changes immediately.
- `src/store/cartStore.js` persists cart items in `localStorage` (`klasik-cart-storage`), so server checkout actions must never trust client-submitted `item.price` or `totalAmount` values.

## 8. Success Metrics

- 100% of scheduled single-product and All-Products discounts activate and expire accurately at their configured `Africa/Lagos` date and time without manual intervention or redeployment.
- 0 orders processed with expired discount prices or client-tampered totals (verified by unit tests on `getEffectivePrice` and checkout actions).
- Store owner can configure, schedule, or cancel a single-product or All-Products discount from `/admin` in under 30 seconds.

## 9. Open Questions

- None blocking PRD approval. Optional default storewide banner headline (e.g., `"Limited Time Sale"`) when no custom banner text is entered will be finalized in the implementation plan if not specified.
