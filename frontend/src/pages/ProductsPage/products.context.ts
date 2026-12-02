import { createContext, useContext } from 'react';
import type { Product } from '@/types/api';
import type { ProductFilters } from '@/features/products/schemas';
import type { ProductsDialog } from './products.reducer';

/** Everything the children of the products page share. Read it with useProductsPage(). */
export interface ProductsPageContextValue {
  /** The list filters; they live in the address bar. */
  filters: ProductFilters;
  setFilters: (patch: Partial<ProductFilters>) => void;
  setPage: (page: number) => void;

  dialog: ProductsDialog;
  openCreate: () => void;
  openEdit: (product: Product) => void;
  openStatus: (product: Product) => void;
  closeDialog: () => void;
}

export const ProductsPageContext = createContext<ProductsPageContextValue | null>(null);

export function useProductsPage(): ProductsPageContextValue {
  const value = useContext(ProductsPageContext);
  if (!value) throw new Error('useProductsPage must be used inside <ProductsProvider>');
  return value;
}
