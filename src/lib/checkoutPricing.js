import { getRedis, getAuthoritativeProducts, getInitialSeedProducts, getStoreDiscount } from './db.js';
import { recalculateCartPricing } from './discounts.js';

/**
 * Resolve authoritative cart line items, subtotal, shipping, and total on the server
 * using Upstash Redis catalog + active storewide/product discount schedules.
 */
export async function resolveAuthoritativeCheckoutPricing(cart, now = new Date()) {
  let authoritativeProducts = [];
  let storeDiscount = null;

  if (getRedis()) {
    [authoritativeProducts, storeDiscount] = await Promise.all([
      getAuthoritativeProducts(),
      getStoreDiscount(),
    ]);
  } else {
    authoritativeProducts = getInitialSeedProducts();
  }

  return recalculateCartPricing(cart, authoritativeProducts, storeDiscount, now);
}
