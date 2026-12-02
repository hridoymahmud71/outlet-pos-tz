import { queryOptions } from '@tanstack/react-query';
import { getCatalog } from './api';

export const posKeys = {
  catalog: (outletSlug: string) => ['pos', outletSlug, 'catalog'] as const,
  catalogSearch: (outletSlug: string, search: string) => ['pos', outletSlug, 'catalog', search] as const,
};

/** Stock must be accurate at the till, so the data goes stale quickly. */
export const catalogQuery = (outletSlug: string, search = '') =>
  queryOptions({
    queryKey: posKeys.catalogSearch(outletSlug, search),
    queryFn: () => getCatalog(outletSlug, search ? { search } : {}),
    staleTime: 5_000,
  });
