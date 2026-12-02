import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { listProducts, type ProductListParams } from './api';

/** One place for every query key of this feature, so invalidation can never miss one. */
export const productKeys = {
  all: ['products'] as const,
  list: (params: ProductListParams) => [...productKeys.all, 'list', params] as const,
};

/** Used by the route loader (to preload) and by the page hook, so both hit the same cache entry. */
export const productListQuery = (params: ProductListParams) =>
  queryOptions({
    queryKey: productKeys.list(params),
    queryFn: () => listProducts(params),
    placeholderData: keepPreviousData,
  });
