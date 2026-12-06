/**
 * Scheduled discount helpers, Africa/Lagos (WAT, UTC+1) schedule normalization,
 * effective pricing resolver, and authoritative cart recalculation.
 */

export const LAGOS_TIMEZONE = 'Africa/Lagos';
export const FREE_SHIPPING_THRESHOLD = 200000;
export const STANDARD_SHIPPING_FEE = 2500;

/**
 * Combine YYYY-MM-DD and HH:MM strings into an Africa/Lagos (+01:00) ISO timestamp.
 */
export function combineLagosDateTime(dateStr, timeStr) {
  if (!dateStr || !timeStr) return null;
  const cleanDate = String(dateStr).trim();
  const cleanTime = String(timeStr).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) return null;
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(cleanTime)) return null;

  const hhmm = cleanTime.slice(0, 5);
  const iso = `${cleanDate}T${hhmm}:00+01:00`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return iso;
}

/**
 * Extract YYYY-MM-DD and HH:MM in Africa/Lagos timezone from any valid date/ISO value.
 */
export function splitLagosDateTime(isoStr) {
  if (!isoStr) return { date: '', time: '' };
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return { date: '', time: '' };

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: LAGOS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);

  const pick = (type) => parts.find((p) => p.type === type)?.value || '';
  const hour = pick('hour') === '24' ? '00' : pick('hour');
  return {
    date: `${pick('year')}-${pick('month')}-${pick('day')}`,
    time: `${hour}:${pick('minute')}`,
  };
}

/**
 * Format an ISO timestamp in Africa/Lagos timezone for display.
 */
export function formatLagosDateTime(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const formatted = new Intl.DateTimeFormat('en-NG', {
    timeZone: LAGOS_TIMEZONE,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
  return `${formatted} WAT`;
}

/**
 * Validate and normalize a discount configuration payload.
 * Returns null if input is null/empty and inactive; throws Error on invalid input.
 */
export function normalizeAndValidateDiscount(input, options = {}) {
  if (!input) return null;

  const { maxFixedPrice = null, allowBannerText = false } = options;
  const active = input.active !== undefined ? Boolean(input.active) : true;
  const type = input.type === 'fixed' ? 'fixed' : 'percent';
  const rawValue = Number(input.value);

  const startsAt =
    input.startsAt ||
    combineLagosDateTime(input.startDate, input.startTime || '00:00');
  const endsAt =
    input.endsAt ||
    combineLagosDateTime(input.endDate, input.endTime || '23:59');

  const hasAnyField = Boolean(
    input.value || input.startsAt || input.endsAt || input.startDate || input.endDate
  );
  if (!active && !hasAnyField) {
    return null;
  }

  if (!Number.isFinite(rawValue) || rawValue <= 0) {
    throw new Error('Discount value must be greater than 0.');
  }
  if (type === 'percent' && (rawValue < 1 || rawValue >= 100)) {
    throw new Error('Percentage discount must be between 1% and 99%.');
  }
  if (
    type === 'fixed' &&
    maxFixedPrice !== null &&
    Number.isFinite(Number(maxFixedPrice)) &&
    rawValue >= Number(maxFixedPrice)
  ) {
    throw new Error('Fixed discount amount must be less than the product price.');
  }

  if (!startsAt || !endsAt) {
    throw new Error('Both start date/time and end date/time are required.');
  }

  const startMs = new Date(startsAt).getTime();
  const endMs = new Date(endsAt).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    throw new Error('Invalid start or end date/time.');
  }
  if (endMs <= startMs) {
    throw new Error('Discount end date/time must be after the start date/time.');
  }

  const normalized = {
    active,
    type,
    value: Math.round(rawValue),
    startsAt,
    endsAt,
    updatedAt: input.updatedAt || new Date().toISOString(),
  };

  if (allowBannerText) {
    const text = typeof input.bannerText === 'string' ? input.bannerText.trim().slice(0, 140) : '';
    normalized.bannerText = text;
  }

  return normalized;
}

/**
 * Classify discount lifecycle state at a given instant: 'off' | 'scheduled' | 'active' | 'expired'.
 */
export function getDiscountStatus(discount, now = new Date()) {
  if (!discount || !discount.active || !discount.startsAt || !discount.endsAt) {
    return 'off';
  }
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const startMs = new Date(discount.startsAt).getTime();
  const endMs = new Date(discount.endsAt).getTime();

  if (Number.isNaN(nowMs) || Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return 'off';
  }
  if (nowMs < startMs) return 'scheduled';
  if (nowMs > endMs) return 'expired';
  return 'active';
}

function buildDiscountResult(originalPrice, discount, source) {
  const rawOff =
    discount.type === 'fixed'
      ? Math.round(Number(discount.value || 0))
      : Math.round((originalPrice * Number(discount.value || 0)) / 100);

  const discountAmount = Math.min(originalPrice, Math.max(0, rawOff));
  const finalPrice = Math.max(0, originalPrice - discountAmount);
  const percentOff =
    originalPrice > 0 ? Math.round((discountAmount / originalPrice) * 100) : 0;

  if (discountAmount <= 0) {
    return noDiscountResult(originalPrice);
  }

  const badgeText =
    discount.type === 'fixed'
      ? `-₦${discountAmount.toLocaleString('en-US')}`
      : `-${Math.round(Number(discount.value))}%`;

  return {
    originalPrice,
    finalPrice,
    discountAmount,
    percentOff,
    isDiscounted: true,
    source,
    type: discount.type,
    value: Number(discount.value),
    startsAt: discount.startsAt,
    endsAt: discount.endsAt,
    badgeText,
    bannerText: source === 'store' ? discount.bannerText || null : null,
  };
}

function noDiscountResult(originalPrice) {
  return {
    originalPrice,
    finalPrice: originalPrice,
    discountAmount: 0,
    percentOff: 0,
    isDiscounted: false,
    source: null,
    type: null,
    value: 0,
    startsAt: null,
    endsAt: null,
    badgeText: null,
    bannerText: null,
  };
}

/**
 * Resolve effective price for a product.
 * Product-specific active discount overrides an active storewide discount.
 */
export function getEffectivePrice(product, storeDiscount = null, now = new Date()) {
  const originalPrice = Math.max(0, Number(product?.price || 0));

  if (product?.discount && getDiscountStatus(product.discount, now) === 'active') {
    return buildDiscountResult(originalPrice, product.discount, 'product');
  }
  if (storeDiscount && getDiscountStatus(storeDiscount, now) === 'active') {
    return buildDiscountResult(originalPrice, storeDiscount, 'store');
  }

  return noDiscountResult(originalPrice);
}

/**
 * Recalculate cart line items and order totals from authoritative products and store discount.
 */
export function recalculateCartPricing(
  cartItems = [],
  authoritativeProducts = [],
  storeDiscount = null,
  now = new Date()
) {
  const productMap = new Map();
  for (const prod of authoritativeProducts || []) {
    if (prod?.id) productMap.set(prod.id, prod);
  }

  let subtotal = 0;
  let originalSubtotal = 0;
  let hasPriceChanges = false;

  const pricedItems = (cartItems || []).map((item) => {
    const qty = Math.max(1, Number(item.quantity || 1));
    const authProduct = item.id ? productMap.get(item.id) : null;
    const reference = authProduct || item;
    const pricing = getEffectivePrice(reference, storeDiscount, now);

    const clientUnit = Number(item.price ?? pricing.finalPrice);
    const priceChanged = Math.round(clientUnit) !== Math.round(pricing.finalPrice);
    if (priceChanged) hasPriceChanges = true;

    const lineTotal = pricing.finalPrice * qty;
    const originalLineTotal = pricing.originalPrice * qty;
    subtotal += lineTotal;
    originalSubtotal += originalLineTotal;

    return {
      ...item,
      title: authProduct?.title || item.title || item.name || 'Klasik Piece',
      price: pricing.finalPrice,
      unitPrice: pricing.finalPrice,
      originalUnitPrice: pricing.originalPrice,
      discountAmount: pricing.discountAmount,
      isDiscounted: pricing.isDiscounted,
      discountSource: pricing.source,
      badgeText: pricing.badgeText,
      quantity: qty,
      lineTotal,
      stock: authProduct?.stock !== undefined ? authProduct.stock : item.stock,
      priceChanged,
    };
  });

  const isFreeShipping = subtotal >= FREE_SHIPPING_THRESHOLD;
  const shippingCost = isFreeShipping ? 0 : STANDARD_SHIPPING_FEE;
  const totalAmount = subtotal + shippingCost;
  const totalSavings = Math.max(0, originalSubtotal - subtotal);

  return {
    pricedItems,
    subtotal,
    originalSubtotal,
    totalSavings,
    isFreeShipping,
    shippingCost,
    totalAmount,
    hasPriceChanges,
  };
}
