import { useMemo, useReducer, type ReactNode } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { initialSaleDetailState, saleDetailReducer } from './saleDetail.reducer';
import { SaleDetailContext, type SaleDetailContextValue } from './saleDetail.context';

const route = getRouteApi('/_authed/outlet/$outletSlug/sales/$receiptNo/');

/** Owns the page state: which receipt (from the URL) and whether the void dialog is open (a reducer). */
export function SaleDetailProvider({ children }: { children: ReactNode }) {
  const { outletSlug, receiptNo } = route.useParams();
  const [state, dispatch] = useReducer(saleDetailReducer, initialSaleDetailState);

  const value = useMemo<SaleDetailContextValue>(
    () => ({
      outletSlug,
      receiptNo: /^\d+$/.test(receiptNo) ? Number(receiptNo) : Number.NaN,
      dialog: state.dialog,
      openVoid: () => dispatch({ type: 'void' }),
      closeDialog: () => dispatch({ type: 'close' }),
    }),
    [outletSlug, receiptNo, state.dialog]
  );

  return <SaleDetailContext.Provider value={value}>{children}</SaleDetailContext.Provider>;
}
