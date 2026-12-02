import { useMemo, useReducer, type ReactNode } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { initialProductDetailState, productDetailReducer } from './productDetail.reducer';
import { ProductDetailContext, type ProductDetailContextValue } from './productDetail.context';

const route = getRouteApi('/_authed/hq/products/$productSlug/');

/** Owns the page state: which product (from the URL) and which dialog is open (a reducer). */
export function ProductDetailProvider({ children }: { children: ReactNode }) {
  const { productSlug } = route.useParams();
  const [state, dispatch] = useReducer(productDetailReducer, initialProductDetailState);

  const value = useMemo<ProductDetailContextValue>(
    () => ({
      productSlug,
      dialog: state.dialog,
      openEdit: () => dispatch({ type: 'edit' }),
      openStatus: () => dispatch({ type: 'status' }),
      closeDialog: () => dispatch({ type: 'close' }),
    }),
    [productSlug, state.dialog]
  );

  return <ProductDetailContext.Provider value={value}>{children}</ProductDetailContext.Provider>;
}
