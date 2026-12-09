# CHANGELOG — kllasikWardrobe-1

## 2026-12-09 — Prevent Duplicate Product Color Swatch Keys

- **Symptom:** React reported duplicate child key `Obsidian Black` in public product color swatches.
- **Root Cause:** `ProductGrid` used color names as React keys, but product data can contain duplicate names.
- **Fix & Regression Coverage:** Swatch keys now combine the color name and its index; `scripts/test-discounts.mjs` verifies the mapping uses unique keys while leaving selection values unchanged.
- **Verification:** `node scripts/test-discounts.mjs` and `npm run build`.

## 2026-12-09 — Prevent Duplicate Admin Product Keys

- **Symptom:** React reported duplicate child key `kwt-custom-638623` in the admin catalog grid.
- **Root Cause:** `createProductAction` generated IDs from only the last six digits of `Date.now()`, allowing collisions for products created close together and when the truncated timestamp repeated.
- **Fix & Regression Coverage:** Generated custom product IDs now use Node's `randomUUID()`; `scripts/test-product-sync.mjs` asserts the ID generator uses UUIDs.
- **Verification:** `node scripts/test-product-sync.mjs` and `npm run build`.

## 2026-12-03 — Scheduled Discounts (Per-Product & All-Products)

- **PRD & Plan:** Added [prd-scheduled-discounts.md](./docs/ai/prd/prd-scheduled-discounts.md) and [scheduled-discounts.md](./docs/ai/plans/active/scheduled-discounts.md).
- **Pricing & Timezone Engine:** Added `src/lib/discounts.js` (`combineLagosDateTime`, `splitLagosDateTime`, `normalizeAndValidateDiscount`, `getDiscountStatus`, `getEffectivePrice`, `recalculateCartPricing`) with `Africa/Lagos` (`+01:00`) scheduling and product-overrides-storewide precedence.
- **Persistence & API:** Extended `src/lib/db.js` with `klasik:store_discount_v1` (`getStoreDiscount`, `saveStoreDiscount`, `clearStoreDiscount`), updated `/api/products`, `src/utils/productSync.js`, `app/page.jsx`, `app/product/[id]/page.jsx`, and `app/admin/page.jsx`.
- **Admin Controls:** Added `app/actions/adminDiscounts.js` (`saveStoreDiscountAction`, `clearStoreDiscountAction`, `updateProductDiscountAction`, `applyProductDiscountsAction`), `src/components/admin/StoreDiscountPanel.jsx` (All-Products discount panel), `src/components/admin/ProductDiscountManager.jsx` (1-or-few searchable product selector, multi-product/single-product schedule editor, and per-product Edit/Pause/Remove manager), and `src/components/admin/ProductDiscountFields.jsx` (create/edit modal per-product scheduling), wired into `src/components/admin/AdminDashboard.jsx` and `app/actions/adminProducts.js`.
- **Storefront & Countdown:** Added `src/components/DiscountCountdown.jsx` and `src/components/StoreDiscountBanner.jsx`; integrated strikethrough pricing, discount badges, and live expiration countdowns into `ProductGrid.jsx`, `QuickViewModal.jsx`, `HomePageClient.jsx`, `ProductPageClient.jsx`, and `AddToCartSection.jsx`.
- **Server Checkout Enforcement:** Added `src/lib/checkoutPricing.js` and updated `CartDrawer.jsx`, `app/checkout/page.jsx`, `app/actions/checkout.js`, and `app/actions/paystack.js` to recalculate line items and totals server-side from authoritative Redis catalog/discount state.
- **Verification:** `node scripts/test-discounts.mjs` (9/9 passed) and `npm run build` (0 errors, 13/13 pages). `npm run lint` failed due to pre-existing `next lint` incompatibility with Next.js 16.3.0 (logged in `docs/ai/NOTES.md` as `N-001`).

## 2026-12-06 — Fix DiscountCountdown SSR Hydration Mismatch

- **Symptom:** React recoverable hydration mismatch on `/` inside `DiscountCountdown` (`src/components/DiscountCountdown.jsx:64`) where SSR countdown text differed from client hydration text by elapsed seconds (`38d 03h 44m 05s` vs `38d 03h 43m 49s`).
- **Cause:** `DiscountCountdown` initialized `remainingMs` synchronously with `Date.now()` (`useState(() => computeRemaining(endsAt))`), producing different output between server render and client hydration.
- **Why Checks Allowed It:** `node scripts/test-discounts.mjs` only tested pure pricing logic in `src/lib/discounts.js`, and `npm run build` does not render dynamic SSR pages with live client hydration.
- **Fix & Regression Test:** Initialized `remainingMs` to `null` in `src/components/DiscountCountdown.jsx` and deferred `computeRemaining(endsAt)` into `useEffect` post-mount; added regression test in `scripts/test-discounts.mjs`.
- **Verification:** `node scripts/test-discounts.mjs` (9/9 passed) and `npm run build` (0 errors, 13/13 pages).

## 2026-12-09 — Fix Invalid Global Stylesheet Directive

- **Symptom:** Next.js build failed while evaluating `src/index.css` with `CssSyntaxError: Unknown word contuine` at line 1.
- **Root Cause:** Accidental `contuine` text was prepended to the first `@tailwind base;` directive.
- **Fix:** Removed the stray text and restored `src/index.css` line 1 to `@tailwind base;`.
- **Regression Coverage:** Added a source-level assertion to `scripts/test-discounts.mjs` that rejects non-directive text before Tailwind directives.
- **Verification:** `node scripts/test-discounts.mjs` passed 10/10 tests; `npm run build` compiled successfully and generated 13/13 routes.
