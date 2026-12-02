import { queryOptions } from '@tanstack/react-query';
import { getOutletSummary, getRevenueByOutlet, getTopProducts, type ReportRange } from './api';

export const reportKeys = {
  all: ['reports'] as const,
  revenue: (range: ReportRange) => [...reportKeys.all, 'revenue', range.from, range.to] as const,
  top: (range: ReportRange) => [...reportKeys.all, 'top', range.from, range.to] as const,
  summary: (outletSlug: string, range: ReportRange) =>
    [...reportKeys.all, 'summary', outletSlug, range.from, range.to] as const,
};

/** The days are in the key; "fresh" is not, so a refresh replaces the same cache entry. */
export const revenueQuery = (range: ReportRange) =>
  queryOptions({ queryKey: reportKeys.revenue(range), queryFn: () => getRevenueByOutlet(range), staleTime: 30_000 });

export const topProductsQuery = (range: ReportRange) =>
  queryOptions({ queryKey: reportKeys.top(range), queryFn: () => getTopProducts(range), staleTime: 30_000 });

export const outletSummaryQuery = (outletSlug: string, range: ReportRange) =>
  queryOptions({
    queryKey: reportKeys.summary(outletSlug, range),
    queryFn: () => getOutletSummary(outletSlug, range),
    staleTime: 30_000,
  });
