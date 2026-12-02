import type { OutletSummary } from '@/types/api';

export interface DailyPoint {
  date: string;
  /** One key per outlet slug, holding that outlet revenue, for plotting only (never summed). */
  [outletSlug: string]: number | string;
}

/** Merges the per-outlet summaries into one row per day for the chart. */
export function toDailyPoints(summaries: OutletSummary[]): DailyPoint[] {
  const byDate = new Map<string, DailyPoint>();
  for (const summary of summaries) {
    for (const day of summary.days) {
      const point = byDate.get(day.date) ?? { date: day.date };
      point[summary.outlet.slug] = Number(day.revenue);
      byDate.set(day.date, point);
    }
  }
  return [...byDate.values()].sort((a, b) => String(a.date).localeCompare(String(b.date)));
}
