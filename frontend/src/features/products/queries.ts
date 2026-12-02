import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { getProduct, listCategories, listProducts, type ProductListParams } from './api';

/** One place for every query key of this feature, so invalidation can never miss one. */
export const productKeys = {
  all: ['products'] as const,
  list: (params: ProductListParams) => [...productKeys.all, 'list', params] as const,
  one: (slug: string) => [...productKeys.all, 'one', slug] as const,
  categories: ['products', 'categories'] as const,
};

/** Used by the route loader (to preload) and by the page hook, so both hit the same cache entry. */
export const productListQuery = (params: ProductListParams) =>
  queryOptions({
    queryKey: productKeys.list(params),
    queryFn: () => listProducts(params),
    placeholderData: keepPreviousData,
  });

export const productQuery = (slug: string) =>
  queryOptions({ queryKey: productKeys.one(slug), queryFn: () => getProduct(slug) });

export const categoriesQuery = queryOptions({
  queryKey: productKeys.categories,
  queryFn: listCategories,
  staleTime: 60_000,
});
