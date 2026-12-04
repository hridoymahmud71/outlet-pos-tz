import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { getSale, listSales, type SaleListParams } from './api';

export const saleKeys = {
  /** Everything cached about one outlet's sales: refresh it all after a void. */
  outlet: (outletSlug: string) => ['sales', outletSlug] as const,
  list: (outletSlug: string, params: SaleListParams) => ['sales', outletSlug, 'list', params] as const,
  one: (outletSlug: string, receiptNo: number) => ['sales', outletSlug, 'one', receiptNo] as const,
};

export const saleListQuery = (outletSlug: string, params: SaleListParams) =>
  queryOptions({
    queryKey: saleKeys.list(outletSlug, params),
    queryFn: () => listSales(outletSlug, params),
    placeholderData: keepPreviousData,
  });

export const saleQuery = (outletSlug: string, receiptNo: number) =>
  queryOptions({ queryKey: saleKeys.one(outletSlug, receiptNo), queryFn: () => getSale(outletSlug, receiptNo) });
