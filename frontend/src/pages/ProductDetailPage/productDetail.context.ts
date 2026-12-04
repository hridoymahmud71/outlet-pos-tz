import { createContext, useContext } from 'react';
import type { ProductDetailDialog } from './productDetail.reducer';

/** Everything the children of the product detail page share. Read it with useProductDetailPage(). */
export interface ProductDetailContextValue {
  productSlug: string;
  dialog: ProductDetailDialog;
  openEdit: () => void;
  openStatus: () => void;
  closeDialog: () => void;
}

export const ProductDetailContext = createContext<ProductDetailContextValue | null>(null);

export function useProductDetailPage(): ProductDetailContextValue {
  const value = useContext(ProductDetailContext);
  if (!value) throw new Error('useProductDetailPage must be used inside <ProductDetailProvider>');
  return value;
}
