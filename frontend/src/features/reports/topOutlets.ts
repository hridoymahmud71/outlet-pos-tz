import type { RevenueByOutlet } from '@/types/api';

/** How many outlets the dashboard draws; with more outlets than this, the rest are added up. */
export const TOP_OUTLETS = 5;

export type OutletRevenue = RevenueByOutlet['outlets'][number];

/** Everything that did not make the top: how many outlets, and their summed revenue and units. */
export interface OtherOutlets {
  count: number;
  revenue: string;
  units: number;
}

const cents = (amount: string) => Math.round(Number(amount) * 100);

/**
 * The outlets with the highest revenue (ties by name), and the rest summed.
 * Money is added as whole cents, so the sum is exact.
 */
export function splitTopOutlets(
  outlets: OutletRevenue[],
  limit = TOP_OUTLETS
): { top: OutletRevenue[]; others: OtherOutlets | null } {
  const ranked = [...outlets].sort(
    (a, b) => cents(b.revenue) - cents(a.revenue) || a.outlet_name.localeCompare(b.outlet_name)
  );
  const top = ranked.slice(0, limit);
  const rest = ranked.slice(limit);
  if (rest.length === 0) return { top, others: null };
  return {
    top,
    others: {
      count: rest.length,
      revenue: (rest.reduce((sum, outlet) => sum + cents(outlet.revenue), 0) / 100).toFixed(2),
      units: rest.reduce((sum, outlet) => sum + outlet.units, 0),
    },
  };
}
