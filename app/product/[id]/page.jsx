import { notFound } from 'next/navigation';
import { getAuthoritativeProductById, getStoreDiscount } from '../../../src/lib/db';
import ProductPageClient from './ProductPageClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function ProductPage({ params }) {
  const { id } = await params;
  
  const [product, storeDiscount] = await Promise.all([
    getAuthoritativeProductById(id),
    getStoreDiscount(),
  ]);

  if (!product) {
    notFound();
  }

  return <ProductPageClient initialProduct={product} initialStoreDiscount={storeDiscount} />;
}
