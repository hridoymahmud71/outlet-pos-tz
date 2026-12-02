import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { getOutlet, listManagers, listOutlets, type OutletListParams } from './api';

/** One place for every query key of this feature, so invalidation can never miss one. */
export const outletKeys = {
  all: ['outlets'] as const,
  list: (params: OutletListParams) => [...outletKeys.all, 'list', params] as const,
  one: (slug: string) => [...outletKeys.all, 'one', slug] as const,
  managers: (slug: string) => [...outletKeys.all, 'managers', slug] as const,
};

export const outletListQuery = (params: OutletListParams) =>
  queryOptions({
    queryKey: outletKeys.list(params),
    queryFn: () => listOutlets(params),
    placeholderData: keepPreviousData,
  });

export const outletQuery = (slug: string) =>
  queryOptions({ queryKey: outletKeys.one(slug), queryFn: () => getOutlet(slug) });

export const managersQuery = (slug: string) =>
  queryOptions({ queryKey: outletKeys.managers(slug), queryFn: () => listManagers(slug) });
