import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  combineLagosDateTime,
  splitLagosDateTime,
  normalizeAndValidateDiscount,
  getDiscountStatus,
  getEffectivePrice,
  recalculateCartPricing,
} from '../src/lib/discounts.js';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`PASS: ${name}`);
    passed += 1;
  } catch (err) {
    console.error(`FAIL: ${name}\n  ${err.message}`);
    failed += 1;
  }
}

test('combineLagosDateTime builds +01:00 ISO timestamp', () => {
  const iso = combineLagosDateTime('2026-12-05', '09:30');
  assert.equal(iso, '2026-12-05T09:30:00+01:00');
});

test('splitLagosDateTime extracts Africa/Lagos date and time regardless of UTC string', () => {
  const split = splitLagosDateTime('2026-12-05T08:30:00Z');
  assert.deepEqual(split, { date: '2026-12-05', time: '09:30' });
});

test('normalizeAndValidateDiscount rejects invalid ranges and values', () => {
  assert.throws(
    () =>
      normalizeAndValidateDiscount({
        active: true,
        type: 'percent',
        value: 100,
        startsAt: '2026-12-05T09:00:00+01:00',
        endsAt: '2026-12-06T09:00:00+01:00',
      }),
    /percentage/i
  );

  assert.throws(
    () =>
      normalizeAndValidateDiscount({
        active: true,
        type: 'percent',
        value: 20,
        startsAt: '2026-12-06T09:00:00+01:00',
        endsAt: '2026-12-05T09:00:00+01:00',
      }),
    /after/i
  );

  assert.throws(
    () =>
      normalizeAndValidateDiscount(
        {
          active: true,
          type: 'fixed',
          value: 40000,
          startsAt: '2026-12-05T09:00:00+01:00',
          endsAt: '2026-12-06T09:00:00+01:00',
        },
        { maxFixedPrice: 35000 }
      ),
    /less than/i
  );
});

test('getDiscountStatus accurately classifies scheduled, active, expired, and off', () => {
  const discount = {
    active: true,
    type: 'percent',
    value: 20,
    startsAt: '2026-12-05T10:00:00+01:00',
    endsAt: '2026-12-05T18:00:00+01:00',
  };

  assert.equal(getDiscountStatus(discount, new Date('2026-12-05T09:59:59+01:00')), 'scheduled');
  assert.equal(getDiscountStatus(discount, new Date('2026-12-05T10:00:00+01:00')), 'active');
  assert.equal(getDiscountStatus(discount, new Date('2026-12-05T18:00:00+01:00')), 'active');
  assert.equal(getDiscountStatus(discount, new Date('2026-12-05T18:00:01+01:00')), 'expired');
  assert.equal(getDiscountStatus({ ...discount, active: false }, new Date('2026-12-05T12:00:00+01:00')), 'off');
});

test('getEffectivePrice applies percentage and fixed discounts accurately', () => {
  const now = new Date('2026-12-05T12:00:00+01:00');
  const productPct = {
    id: 'kwt-01',
    price: 35000,
    discount: {
      active: true,
      type: 'percent',
      value: 20,
      startsAt: '2026-12-05T09:00:00+01:00',
      endsAt: '2026-12-06T09:00:00+01:00',
    },
  };
  const resPct = getEffectivePrice(productPct, null, now);
  assert.equal(resPct.isDiscounted, true);
  assert.equal(resPct.originalPrice, 35000);
  assert.equal(resPct.finalPrice, 28000);
  assert.equal(resPct.discountAmount, 7000);
  assert.equal(resPct.percentOff, 20);
  assert.equal(resPct.badgeText, '-20%');
  assert.equal(resPct.source, 'product');

  const productFixed = {
    id: 'kwt-02',
    price: 40000,
    discount: {
      active: true,
      type: 'fixed',
      value: 5000,
      startsAt: '2026-12-05T09:00:00+01:00',
      endsAt: '2026-12-06T09:00:00+01:00',
    },
  };
  const resFixed = getEffectivePrice(productFixed, null, now);
  assert.equal(resFixed.finalPrice, 35000);
  assert.equal(resFixed.discountAmount, 5000);
  assert.equal(resFixed.badgeText, '-₦5,000');
});

test('getEffectivePrice enforces product override over storewide discount', () => {
  const now = new Date('2026-12-05T12:00:00+01:00');
  const storeDiscount = {
    active: true,
    type: 'percent',
    value: 25,
    startsAt: '2026-12-05T00:00:00+01:00',
    endsAt: '2026-12-07T23:59:00+01:00',
    bannerText: 'Weekend Sale',
  };
  const productWithOwn = {
    id: 'kwt-01',
    price: 40000,
    discount: {
      active: true,
      type: 'percent',
      value: 10,
      startsAt: '2026-12-05T00:00:00+01:00',
      endsAt: '2026-12-06T00:00:00+01:00',
    },
  };
  const productWithoutOwn = {
    id: 'kwt-02',
    price: 40000,
  };

  const ownRes = getEffectivePrice(productWithOwn, storeDiscount, now);
  assert.equal(ownRes.source, 'product');
  assert.equal(ownRes.finalPrice, 36000);

  const storeRes = getEffectivePrice(productWithoutOwn, storeDiscount, now);
  assert.equal(storeRes.source, 'store');
  assert.equal(storeRes.finalPrice, 30000);
  assert.equal(storeRes.bannerText, 'Weekend Sale');
});

test('recalculateCartPricing prevents stale/tampered prices and handles expiration', () => {
  const catalog = [
    {
      id: 'kwt-01',
      title: 'Test Tee',
      price: 50000,
      stock: 5,
      discount: {
        active: true,
        type: 'percent',
        value: 20,
        startsAt: '2026-12-05T09:00:00+01:00',
        endsAt: '2026-12-05T12:00:00+01:00',
      },
    },
  ];
  const clientCart = [{ id: 'kwt-01', title: 'Test Tee', price: 1000, quantity: 2, size: 'L', color: 'Black' }];

  const duringSale = recalculateCartPricing(clientCart, catalog, null, new Date('2026-12-05T11:00:00+01:00'));
  assert.equal(duringSale.pricedItems[0].unitPrice, 40000);
  assert.equal(duringSale.subtotal, 80000);
  assert.equal(duringSale.shippingCost, 2500);
  assert.equal(duringSale.totalAmount, 82500);
  assert.equal(duringSale.hasPriceChanges, true);

  const afterSale = recalculateCartPricing(
    [{ id: 'kwt-01', title: 'Test Tee', price: 40000, quantity: 4, size: 'L', color: 'Black' }],
    catalog,
    null,
    new Date('2026-12-05T12:01:00+01:00')
  );
  assert.equal(afterSale.pricedItems[0].unitPrice, 50000);
  assert.equal(afterSale.subtotal, 200000);
  assert.equal(afterSale.shippingCost, 0);
  assert.equal(afterSale.totalAmount, 200000);
  assert.equal(afterSale.hasPriceChanges, true);
});

test('selective product discounts apply only to targeted products', () => {
  const now = new Date('2026-12-05T12:00:00+01:00');
  const catalog = [
    {
      id: 'kwt-01',
      title: 'Targeted Tee',
      price: 35000,
      discount: {
        active: true,
        type: 'fixed',
        value: 5000,
        startsAt: '2026-12-05T09:00:00+01:00',
        endsAt: '2026-12-05T18:00:00+01:00',
      },
    },
    {
      id: 'kwt-02',
      title: 'Full Price Jeans',
      price: 55000,
    },
  ];
  const summary = recalculateCartPricing(
    [
      { id: 'kwt-01', price: 35000, quantity: 1 },
      { id: 'kwt-02', price: 55000, quantity: 1 },
    ],
    catalog,
    null,
    now
  );
  assert.equal(summary.pricedItems[0].unitPrice, 30000);
  assert.equal(summary.pricedItems[0].isDiscounted, true);
  assert.equal(summary.pricedItems[1].unitPrice, 55000);
  assert.equal(summary.pricedItems[1].isDiscounted, false);
  assert.equal(summary.subtotal, 85000);
  assert.equal(summary.totalSavings, 5000);
});

test('DiscountCountdown defers Date.now() calculation until post-mount to prevent hydration mismatch', () => {
  const countdownSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/DiscountCountdown.jsx'),
    'utf8'
  );
  assert.match(countdownSrc, /useState\(null\)/);
  assert.doesNotMatch(countdownSrc, /useState\(\(\)\s*=>\s*computeRemaining/);
});

test('global stylesheet starts with valid Tailwind directives', () => {
  const stylesheet = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  assert.match(stylesheet, /^@tailwind base;/);
  assert.doesNotMatch(stylesheet, /^contuine@tailwind base;/);
});

test('ProductGrid gives duplicate color names unique swatch keys', () => {
  const productGrid = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ProductGrid.jsx'), 'utf8');
  assert.match(productGrid, /product\.colors\.map\(\(color, colorIndex\) =>/);
  assert.match(productGrid, /key=\{`\$\{color\.name\}-\$\{colorIndex\}`\}/);
});

console.log(`\nDiscount test summary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
