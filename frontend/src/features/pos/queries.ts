import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { CATALOG_PAGE_SIZE, getCatalogCategories, getCatalogPage } from './api';

export interface CatalogFilters {
  search?: string;
  category?: string;
}

export const posKeys = {
  /** Everything cached for one outlet's till: drop it all after a sale. */
  outlet: (outletSlug: string) => ['pos', outletSlug] as const,
  catalog: (outletSlug: string, filters: CatalogFilters) =>
    ['pos', outletSlug, 'catalog', filters.search ?? '', filters.category ?? ''] as const,
  categories: (outletSlug: string) => ['pos', outletSlug, 'categories'] as const,
  lookup: (outletSlug: string, code: string) => ['pos', outletSlug, 'lookup', code] as const,
};

/**
 * The products shown on the till, page by page. A new search or category is a new key, so it starts
 * again at page 1 from the server. Stock must be accurate at the till, so the data goes stale quickly.
 */
export const catalogQuery = (outletSlug: string, filters: CatalogFilters) =>
  infiniteQueryOptions({
    queryKey: posKeys.catalog(outletSlug, filters),
    queryFn: ({ pageParam }) =>
      getCatalogPage(outletSlug, { ...filters, page: pageParam, limit: CATALOG_PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.currentPage < last.meta.totalPages ? last.meta.currentPage + 1 : undefined),
    staleTime: 5_000,
  });

export const categoriesQuery = (outletSlug: string) =>
  queryOptions({
    queryKey: posKeys.categories(outletSlug),
    queryFn: () => getCatalogCategories(outletSlug),
    staleTime: 30_000,
  });

/** A single look-up of a scanned or typed code: a handful of matches is all that is needed. */
export const lookupQuery = (outletSlug: string, code: string) =>
  queryOptions({
    queryKey: posKeys.lookup(outletSlug, code),
    queryFn: () => getCatalogPage(outletSlug, { search: code, page: 1, limit: 20 }),
    staleTime: 5_000,
  });
