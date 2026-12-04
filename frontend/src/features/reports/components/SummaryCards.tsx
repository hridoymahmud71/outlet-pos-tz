import { CalendarDays, Coins, Package, TrendingUp } from 'lucide-react';
import { formatMoney } from '@/lib/format';
import type { OutletSummary } from '@/types/api';
import { StatCard } from '@/components/common/StatCard';
import { shortDay } from '../dates';
import { summaryFacts } from '../summaryFacts';

/** The four headline numbers of an outlet for the range. Presentational. */
export function SummaryCards({ summary, days }: { summary: OutletSummary; days: number }) {
  const { bestDay, dailyAverage } = summaryFacts(summary);
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        label="Revenue"
        icon={Coins}
        value={formatMoney(summary.total_revenue)}
        hint={`Last ${days} days, voids not counted`}
      />
      <StatCard label="Units sold" icon={Package} value={summary.total_units} hint="Items on completed sales" />
      <StatCard
        label="Best day"
        icon={CalendarDays}
        value={bestDay ? shortDay(bestDay.date) : 'No sales yet'}
        hint={bestDay ? formatMoney(bestDay.revenue) : undefined}
      />
      <StatCard label="Daily average" icon={TrendingUp} value={formatMoney(dailyAverage)} hint="Quiet days included" />
    </div>
  );
}
