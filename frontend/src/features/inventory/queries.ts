import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { listStock, type StockListParams } from './api';

export const inventoryKeys = {
  /** Everything cached about one outlet's stock: refresh it all after a change. */
  outlet: (outletSlug: string) => ['inventory', outletSlug] as const,
  list: (outletSlug: string, params: StockListParams) => ['inventory', outletSlug, 'list', params] as const,
};

/** Stock must be accurate, so it goes stale quickly. */
export const stockListQuery = (outletSlug: string, params: StockListParams) =>
  queryOptions({
    queryKey: inventoryKeys.list(outletSlug, params),
    queryFn: () => listStock(outletSlug, params),
    placeholderData: keepPreviousData,
    staleTime: 5_000,
  });
