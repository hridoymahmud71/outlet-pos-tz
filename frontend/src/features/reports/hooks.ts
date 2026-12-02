import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { getOutletSummary, getRevenueByOutlet, getTopProducts, type ReportRange } from './api';
import { outletSummaryQuery, reportKeys, revenueQuery, topProductsQuery } from './queries';

export const useRevenueByOutlet = (range: ReportRange) => useQuery(revenueQuery(range));
export const useTopProducts = (range: ReportRange) => useQuery(topProductsQuery(range));

/** One summary per outlet, for the daily revenue chart. */
export const useOutletSummaries = (outletSlugs: string[], range: ReportRange) =>
  useQueries({ queries: outletSlugs.map((slug) => outletSummaryQuery(slug, range)) });

/** Recomputes every report of the range on the server (bypassing its cache) and stores the answers. */
export const useRefreshReports = (range: ReportRange, outletSlugs: string[]) => {
  const queryClient = useQueryClient();
  const fresh = { ...range, fresh: 'yes' as const };
  return async () => {
    const [revenue, top, ...summaries] = await Promise.all([
      getRevenueByOutlet(fresh),
      getTopProducts(fresh),
      ...outletSlugs.map((slug) => getOutletSummary(slug, fresh)),
    ]);
    queryClient.setQueryData(reportKeys.revenue(range), revenue);
    queryClient.setQueryData(reportKeys.top(range), top);
    outletSlugs.forEach((slug, index) => queryClient.setQueryData(reportKeys.summary(slug, range), summaries[index]));
  };
};
