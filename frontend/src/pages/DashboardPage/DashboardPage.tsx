import { lazy, Suspense, useState } from 'react';
import { Coins, Package, Trophy } from 'lucide-react';
import { toApiError } from '@/lib/errors';
import { formatDateTime, formatMoney } from '@/lib/format';
import { toast } from '@/lib/toast';
import { DashboardToolbar } from '@/features/reports/components/DashboardToolbar';
import { RevenueTable } from '@/features/reports/components/RevenueTable';
import { TopProductsPanel } from '@/features/reports/components/TopProductsPanel';
import { splitTopOutlets, TOP_OUTLETS } from '@/features/reports/topOutlets';
import { useOutletSummaries, useRefreshReports, useRevenueByOutlet, useTopProducts } from '@/features/reports/hooks';
import { usePageTitle } from '@/hooks/usePageTitle';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/PageStates';
import { StatCard } from '@/components/common/StatCard';
import { useDashboardPage } from './dashboard.context';
import { DashboardProvider } from './DashboardProvider';

// The charts bring in the Recharts library, so they load only when the dashboard is opened.
const RevenueByOutletChart = lazy(() =>
  import('@/features/reports/components/RevenueByOutletChart').then((m) => ({ default: m.RevenueByOutletChart }))
);
const DailyRevenueChart = lazy(() =>
  import('@/features/reports/components/DailyRevenueChart').then((m) => ({ default: m.DailyRevenueChart }))
);

export function DashboardPage() {
  usePageTitle('Dashboard');
  return (
    <DashboardProvider>
      <DashboardContent />
    </DashboardProvider>
  );
}

const Section = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <section className="mt-6">
    <h3 className="text-base font-semibold">{title}</h3>
    <p className="mb-2 min-h-4 text-xs text-muted">{hint}</p>
    {children}
  </section>
);

/** Loads the reports and decides what to show; wires the page context to the feature components. */
function DashboardContent() {
  const { days, setDays, range } = useDashboardPage();
  const revenue = useRevenueByOutlet(range);
  const top = useTopProducts(range);
  // With many outlets only the highest-revenue ones are drawn; the rest are added up in one row.
  const { top: topOutlets, others } = splitTopOutlets(revenue.data?.data.outlets ?? []);
  const slugs = topOutlets.map((outlet) => outlet.outlet_slug);
  const summaries = useOutletSummaries(slugs, range);
  const refreshReports = useRefreshReports(range, slugs);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await refreshReports();
    } catch (error) {
      toast.error(toApiError(error).message);
    } finally {
      setRefreshing(false);
    }
  };

  const updated = revenue.data ? `Updated ${formatDateTime(revenue.data.meta.generated_at)}` : '';
  const toolbar = (
    <DashboardToolbar days={days} onDays={setDays} onRefresh={() => void refresh()} refreshing={refreshing} updated={updated} />
  );

  if (revenue.isPending) return <div>{toolbar}<LoadingState label="Loading reports" /></div>;
  if (revenue.isError) {
    return <div>{toolbar}<ErrorState error={revenue.error} onRetry={() => void revenue.refetch()} /></div>;
  }

  const report = revenue.data.data;
  const best = topOutlets[0];
  const loadedSummaries = summaries.flatMap((query) => (query.data ? [query.data.data] : []));

  return (
    <div>
      {toolbar}
      {report.outlets.length === 0 ? (
        <EmptyState title="No outlets yet">Create an outlet to see its sales here.</EmptyState>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Revenue" icon={Coins} value={formatMoney(report.total_revenue)} hint={`Last ${days} days, voids not counted`} />
            <StatCard label="Units sold" icon={Package} value={report.total_units} hint={`${report.outlets.length} outlets`} />
            <StatCard
              label="Best outlet"
              icon={Trophy}
              value={best && Number(best.revenue) > 0 ? best.outlet_name : 'No sales yet'}
              hint={best && Number(best.revenue) > 0 ? formatMoney(best.revenue) : undefined}
            />
          </div>

          <Section
            title="Revenue by outlet"
            hint={`Top ${TOP_OUTLETS} outlets by revenue in this period.${others ? ` The other ${others.count} are added up as "Other outlets".` : ''}`}
          >
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="card p-4">
                <Suspense fallback={<LoadingState label="Loading chart" />}>
                  <RevenueByOutletChart top={topOutlets} others={others} />
                </Suspense>
              </div>
              <RevenueTable top={topOutlets} others={others} />
            </div>
          </Section>

          <Section
            title="Daily revenue"
            hint={`Top ${TOP_OUTLETS} outlets by revenue in this period${others ? ` (${others.count} more not drawn)` : ''}.`}
          >
            <div className="card p-4">
              {loadedSummaries.length === 0 ? (
                <LoadingState label="Loading daily revenue" />
              ) : (
                <Suspense fallback={<LoadingState label="Loading chart" />}>
                  <DailyRevenueChart summaries={loadedSummaries} />
                </Suspense>
              )}
            </div>
          </Section>

          <Section
            title="Top 5 products by outlet"
            hint={`For the top ${TOP_OUTLETS} outlets by revenue in this period.`}
          >
            {top.isPending && <LoadingState label="Loading best sellers" />}
            {top.isError && <ErrorState error={top.error} onRetry={() => void top.refetch()} />}
            {top.isSuccess && <TopProductsPanel report={top.data.data} outletSlugs={slugs} />}
          </Section>
        </>
      )}
    </div>
  );
}
