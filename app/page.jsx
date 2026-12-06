import { getAuthoritativeProducts, getStoreDiscount } from '../src/lib/db.js';
import { HomePageClient } from './HomePageClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function HomePage() {
  let initialProducts = null;
  let initialStoreDiscount = null;
  let initialError = null;

  try {
    [initialProducts, initialStoreDiscount] = await Promise.all([
      getAuthoritativeProducts(),
      getStoreDiscount(),
    ]);
  } catch (err) {
    console.error('[HomePage] Error loading authoritative products:', err.message);
    initialError = err.message || 'Database connection unavailable';
  }

  return (
    <HomePageClient 
      initialProducts={initialProducts} 
      initialStoreDiscount={initialStoreDiscount}
      initialError={initialError} 
    />
  );
}
