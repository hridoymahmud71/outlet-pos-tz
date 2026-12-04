import { fromCents, toCents } from '@/lib/money';
import type { OutletSummary } from '@/types/api';

export interface SummaryFacts {
  /** The day with the most revenue (the earliest of equal days); null when nothing was sold. */
  bestDay: { date: string; revenue: string } | null;
  /** Revenue spread over every day of the range, quiet days included. */
  dailyAverage: string;
}

/** Two numbers worth a card, worked out in whole cents so they are exact. */
export function summaryFacts(summary: OutletSummary): SummaryFacts {
  const days = summary.days;
  let best: { date: string; cents: number } | null = null;
  for (const day of days) {
    const cents = toCents(day.revenue);
    if (cents > 0 && (!best || cents > best.cents)) best = { date: day.date, cents };
  }
  const average = days.length === 0 ? 0 : Math.round(toCents(summary.total_revenue) / days.length);
  return {
    bestDay: best ? { date: best.date, revenue: fromCents(best.cents) } : null,
    dailyAverage: fromCents(average),
  };
}
