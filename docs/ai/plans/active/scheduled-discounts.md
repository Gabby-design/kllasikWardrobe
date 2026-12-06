---
doc: plans/scheduled-discounts
purpose: "Implementation plan for scheduled per-product and storewide catalog discounts with Africa/Lagos start/end date-time control"
authority: canonical
hosts_rules: []
mirrors_rules: [RULE-WF-002]
last_reviewed: "2026-12-03"
---

# Plan: Scheduled Discounts (Per-Product & All-Products)

**Status:** completed · **Classification:** feature · **Source:** [prd-scheduled-discounts.md](../../prd/prd-scheduled-discounts.md) · **Owner approval:** approved 2026-12-03

## Objective

Add an admin-controlled Scheduled Discount System for Klasik Wardrobe supporting percentage (`%`) and fixed (`₦`) discounts on either a single product or the entire product catalog ("All Products"), with explicit start date/time and end date/time scheduling in `Africa/Lagos` (`UTC+1`), storefront pricing/countdown display, and server-authoritative checkout recalculation.

## Scope

- Pure discount validation, `Africa/Lagos` (`+01:00`) timestamp normalization, and `getEffectivePrice` pricing engine (`src/lib/discounts.js`).
- Storewide discount persistence (`klasik:store_discount_v1`) and per-product `discount` field support in Upstash Redis (`src/lib/db.js`).
- Admin server actions and product action updates for saving/clearing storewide and per-product scheduled discounts with session auth and validation (`app/actions/adminDiscounts.js`, `app/actions/adminProducts.js`).
- Modular Admin UI components for storewide catalog discount control (`src/components/admin/StoreDiscountPanel.jsx`) and per-product discount fields (`src/components/admin/ProductDiscountFields.jsx`), integrated into `src/components/admin/AdminDashboard.jsx` and `app/admin/page.jsx`.
- Reusable live countdown timer (`src/components/DiscountCountdown.jsx`) and storewide sale banner (`src/components/StoreDiscountBanner.jsx`).
- Storefront and cart/checkout price integration (`app/page.jsx`, `app/HomePageClient.jsx`, `app/product/[id]/page.jsx`, `app/product/[id]/ProductPageClient.jsx`, `app/api/products/route.js`, `src/components/ProductGrid.jsx`, `src/components/QuickViewModal.jsx`, `src/components/ShopTheLook.jsx`, `src/components/CartDrawer.jsx`, `app/checkout/page.jsx`).
- Server-authoritative discount recalculation at checkout (`app/actions/checkout.js`, `app/actions/paystack.js`).
- Automated verification script (`scripts/test-discounts.mjs`).

## Non-goals

- Customer-entered coupon or promo codes.
- Category-only, collection-only, or multi-select subset discount rules.
- Stacking multiple discounts on the same product.
- Recurring weekly/monthly cron schedules.
- Historical discount campaign analytics or A/B price testing.

## Dependencies

- Upstash Redis (`KV_REST_API_URL`, `KV_REST_API_TOKEN`) already configured in `src/lib/db.js`.
- Existing admin session authentication (`checkAdminSession` in `app/actions/adminAuth.js`).
- Existing `Africa/Lagos` date/time conventions from `src/lib/analytics.js`.

## Existing Code to Reuse

- `src/lib/db.js` (`ensureRedis`, `parseRedisProduct`, `saveAuthoritativeProduct`, `getAuthoritativeProducts`, `getAuthoritativeProductById`) for Redis persistence and read-back verification.
- `app/actions/adminAuth.js` (`checkAdminSession`) and `app/actions/adminProducts.js` (`revalidateAllProductPaths` pattern) for admin auth and ISR cache invalidation.
- `src/lib/analytics.js` (`Intl.DateTimeFormat` with `timeZone: 'Africa/Lagos'`) pattern for Lagos timezone handling.
- `src/utils/productSync.js` (`broadcastProductChange`, `subscribeToProductChanges`) for cross-tab/live catalog refresh when admin updates discounts.

## Files Expected to Change

- **New:** `src/lib/discounts.js`, `src/components/admin/StoreDiscountPanel.jsx`, `src/components/admin/ProductDiscountFields.jsx`, `src/components/DiscountCountdown.jsx`, `src/components/StoreDiscountBanner.jsx`, `app/actions/adminDiscounts.js`, `scripts/test-discounts.mjs`
- **Modified:** `src/lib/db.js`, `app/actions/adminProducts.js`, `app/api/products/route.js`, `app/admin/page.jsx`, `src/components/admin/AdminDashboard.jsx`, `app/page.jsx`, `app/HomePageClient.jsx`, `app/product/[id]/page.jsx`, `app/product/[id]/ProductPageClient.jsx`, `src/components/ProductGrid.jsx`, `src/components/QuickViewModal.jsx`, `src/components/ShopTheLook.jsx`, `src/components/CartDrawer.jsx`, `app/checkout/page.jsx`, `app/actions/checkout.js`, `app/actions/paystack.js`

## Ordered Tasks

| ID | Task | Acceptance criteria | Status |
| --- | --- | --- | --- |
| `DP01`, `DP02`, `DP03` | Create `src/lib/discounts.js` with discount schema validation, `Africa/Lagos` (`+01:00`) date/time normalization & splitting helpers, status classifier (`Active`/`Scheduled`/`Expired`/`Off`), and `getEffectivePrice(product, storeDiscount, now)` | Unit tests verify `%` and fixed `₦` math, `[startsAt, endsAt]` window boundaries in `+01:00`, product override precedence over storewide discount, non-negative price clamping, and invalid schedule rejection (`endsAt <= startsAt`, `value <= 0`, `percent >= 100`) | done |
| `DP04` | Extend `src/lib/db.js` (`REDIS_STORE_DISCOUNT_KEY = 'klasik:store_discount_v1'`, `getStoreDiscount`, `saveStoreDiscount`, `clearStoreDiscount`) and update `/api/products`, `app/page.jsx`, `app/product/[id]/page.jsx`, and `app/admin/page.jsx` to fetch and pass `storeDiscount` | `getStoreDiscount()` reads/verifies from Upstash Redis; `/api/products` returns `{ products, storeDiscount }`; storefront SSR pages pass `storeDiscount` cleanly | done |
| `AD01`, `AD03`, `AD04` | Create `app/actions/adminDiscounts.js` (`saveStoreDiscountAction`, `clearStoreDiscountAction`) and `src/components/admin/StoreDiscountPanel.jsx`; integrate into `AdminDashboard.jsx` | Authenticated admin can set All-Products `%` or `₦` discount with start date + time and end date + time (`WAT / Africa/Lagos`), optional banner headline, active toggle, live status badge, and clear button; triggers `revalidatePath` and `broadcastProductChange` | done |
| `AD02`, `AD03`, `AD04` | Create `src/components/admin/ProductDiscountFields.jsx`, update `app/actions/adminProducts.js` (`createProductAction`, `updateProductAction`) and `AdminDashboard.jsx` create/edit modals + catalog row badges | Admin can add, edit, toggle, or clear a per-product scheduled discount (`%` or `₦`, start/end date & time in `WAT`) with live discounted price preview; existing `discount` is preserved/updated cleanly; catalog rows show discount status badges | done |
| `SF01`, `SF02`, `SF03` | Create `DiscountCountdown.jsx` and `StoreDiscountBanner.jsx`; integrate `getEffectivePrice`, strikethrough original price, sale badge, and live countdown into `HomePageClient.jsx`, `ProductGrid.jsx`, `QuickViewModal.jsx`, `ProductPageClient.jsx`, and `ShopTheLook.jsx` | Active discounts show strikethrough original `₦` price, sale `₦` price, `-X%` / `-₦X` badge, and live countdown until `endsAt`; storewide banner renders when All-Products sale is active; price reverts automatically when countdown expires | done |
| `CK01`, `CK02`, `CK03` | Update `CartDrawer.jsx` and `app/checkout/page.jsx` for live catalog/storewide price evaluation; update `app/actions/checkout.js` and `app/actions/paystack.js` to fetch authoritative Redis products + store discount and recalculate line-item prices, shipping, and `totalAmount` on the server | Cart UI and `/checkout` display live effective prices and strikethrough savings; `submitManualOrder` and `checkoutAction` ignore client-tampered or expired cart prices, charge/record authoritative server-computed prices in Supabase/Paystack/emails, and surface price-change notices if a discount expired or started | done |
| `VERIFY` | Add `scripts/test-discounts.mjs` and run full verification (`node scripts/test-discounts.mjs`, `npm run lint`, `npm run build`) | All automated discount/pricing/checkout tests pass; `npm run lint` and `npm run build` succeed with zero errors | done |

## Verification

- `node scripts/test-discounts.mjs` — tests `src/lib/discounts.js` (`%` off, fixed `₦` off, Lagos timezone boundary start/end, product override precedence, invalid input rejection, server checkout price recalculation).
- `npm run lint` — verifies Next.js ESLint rules pass across all modified and new files.
- `npm run build` — verifies production Next.js Turbopack build compiles cleanly with zero errors.
- Note: `package.json` defines `lint` and `build` (no `typecheck` or `npm test` scripts); automated unit checks live in `scripts/test-discounts.mjs`.

## Documentation Impact

- `docs/ai/prd/prd-scheduled-discounts.md` — mark status `approved` once plan is approved and tasks execute.
- `docs/ai/plans/active/scheduled-discounts.md` — update task statuses as work progresses; move to `completed` / update `docs/ai/plans/INDEX.md` upon completion.
- `docs/ai/MEMORY.md` — update Current Position, Architecture (`klasik:store_discount_v1`, `src/lib/discounts.js`), and Features after implementation.
- `CHANGELOG.md` — record implemented Scheduled Discounts feature and verification results upon completion.

## Owner Decisions Required

- **Plan approval:** Approve this implementation plan to begin execution (PRD options A1=Both `%` and `₦`, A2=Product overrides Storewide, A3=Strikethrough + badge + countdown + banner, A4=`Africa/Lagos` + server checkout re-calculation already confirmed).
