'use server';

import { revalidatePath } from 'next/cache';
import { checkAdminSession } from './adminAuth.js';
import {
  saveStoreDiscount,
  clearStoreDiscount,
  getAuthoritativeProductById,
  saveAuthoritativeProduct,
} from '../../src/lib/db.js';
import { normalizeAndValidateDiscount } from '../../src/lib/discounts.js';

function revalidateStorefrontPaths(productId = null) {
  try {
    revalidatePath('/', 'page');
    revalidatePath('/catalog', 'page');
    revalidatePath('/admin', 'page');
    revalidatePath('/checkout', 'page');
    if (productId) {
      revalidatePath(`/product/${productId}`, 'page');
    }
  } catch (err) {
    console.warn('Revalidation notice:', err.message);
  }
}

/**
 * Save or update the storewide (All Products) scheduled discount.
 */
export async function saveStoreDiscountAction(payload) {
  try {
    const isAuthed = await checkAdminSession();
    if (!isAuthed) {
      return { success: false, error: 'Unauthorized: Administrator authentication required' };
    }

    const validated = normalizeAndValidateDiscount(payload, { allowBannerText: true });
    if (!validated) {
      await clearStoreDiscount();
      revalidateStorefrontPaths();
      return { success: true, storeDiscount: null };
    }

    const saved = await saveStoreDiscount(validated);
    revalidateStorefrontPaths();
    return { success: true, storeDiscount: saved };
  } catch (err) {
    console.error('saveStoreDiscountAction error:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Clear/delete the storewide scheduled discount.
 */
export async function clearStoreDiscountAction() {
  try {
    const isAuthed = await checkAdminSession();
    if (!isAuthed) {
      return { success: false, error: 'Unauthorized: Administrator authentication required' };
    }

    await clearStoreDiscount();
    revalidateStorefrontPaths();
    return { success: true, storeDiscount: null };
  } catch (err) {
    console.error('clearStoreDiscountAction error:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Update or clear a single product's scheduled discount directly.
 */
export async function updateProductDiscountAction(productId, discountPayload) {
  try {
    const isAuthed = await checkAdminSession();
    if (!isAuthed) {
      return { success: false, error: 'Unauthorized: Administrator authentication required' };
    }
    if (!productId) {
      return { success: false, error: 'Product ID is required' };
    }

    const existing = await getAuthoritativeProductById(productId);
    if (!existing) {
      return { success: false, error: `Product ${productId} not found` };
    }

    const validated = discountPayload
      ? normalizeAndValidateDiscount(discountPayload, { maxFixedPrice: existing.price })
      : null;

    const updated = { ...existing };
    if (validated) {
      updated.discount = validated;
    } else {
      delete updated.discount;
    }

    const verified = await saveAuthoritativeProduct(updated);
    revalidateStorefrontPaths(productId);
    return { success: true, product: verified };
  } catch (err) {
    console.error('updateProductDiscountAction error:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Apply or clear a scheduled discount across one or more selected product IDs.
 */
export async function applyProductDiscountsAction(productIds, discountPayload) {
  try {
    const isAuthed = await checkAdminSession();
    if (!isAuthed) {
      return { success: false, error: 'Unauthorized: Administrator authentication required' };
    }

    const uniqueIds = Array.from(new Set((productIds || []).filter(Boolean)));
    if (uniqueIds.length === 0) {
      return { success: false, error: 'Select at least one product.' };
    }

    const existingProducts = await Promise.all(
      uniqueIds.map((id) => getAuthoritativeProductById(id))
    );

    const missingIdx = existingProducts.findIndex((p) => !p);
    if (missingIdx !== -1) {
      return { success: false, error: `Product ${uniqueIds[missingIdx]} not found` };
    }

    // Validate against every selected product before saving any
    const validatedPerProduct = existingProducts.map((prod) => {
      if (!discountPayload) return null;
      try {
        return normalizeAndValidateDiscount(discountPayload, {
          maxFixedPrice: prod.price,
        });
      } catch (err) {
        throw new Error(`${prod.title}: ${err.message}`);
      }
    });

    const updatedProducts = [];
    for (let i = 0; i < existingProducts.length; i++) {
      const next = { ...existingProducts[i] };
      if (validatedPerProduct[i]) {
        next.discount = validatedPerProduct[i];
      } else {
        delete next.discount;
      }
      const verified = await saveAuthoritativeProduct(next);
      revalidateStorefrontPaths(verified.id);
      updatedProducts.push(verified);
    }

    return { success: true, products: updatedProducts };
  } catch (err) {
    console.error('applyProductDiscountsAction error:', err);
    return { success: false, error: err.message };
  }
}
