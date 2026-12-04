import { lazy, Suspense, useState, type ReactNode } from 'react';
import { DashboardToolbar } from '@/features/reports/components/DashboardToolbar';
import { SummaryCards } from '@/features/reports/components/SummaryCards';
import { TopProductsTable } from '@/features/reports/components/TopProductsTable';
import { useOutletSummary, useRefreshOutletSummary } from '@/features/reports/hooks';
import { usePageTitle } from '@/hooks/usePageTitle';
import { toApiError } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { toast } from '@/lib/toast';
import { ErrorState, LoadingState } from '@/components/common/PageStates';
import { useSummaryPage } from './summary.context';
import { SummaryProvider } from './SummaryProvider';

// The chart brings in the Recharts library, so it loads only when the page is opened.
const DailyRevenueChart = lazy(() =>
  import('@/features/reports/components/DailyRevenueChart').then((m) => ({ default: m.DailyRevenueChart }))
);

export function OutletSummaryPage() {
  usePageTitle('Summary');
  return (
    <SummaryProvider>
      <SummaryContent />
    </SummaryProvider>
  );
}

const Section = ({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) => (
  <section className="mt-6">
    <h3 className="text-base font-semibold">{title}</h3>
    <p className="mb-2 min-h-4 text-xs text-muted">{hint}</p>
    {children}
  </section>
);

/** Loads the summary and decides what to show; wires the page context to the feature components. */
function SummaryContent() {
  const { outletSlug, days, setDays, range } = useSummaryPage();
  const summary = useOutletSummary(outletSlug, range);
  const refreshSummary = useRefreshOutletSummary(outletSlug, range);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await refreshSummary();
    } catch (error) {
      toast.error(toApiError(error).message);
    } finally {
      setRefreshing(false);
    }
  };

  const updated = summary.data ? `Updated ${formatDateTime(summary.data.meta.generated_at)}` : '';
  const toolbar = (
    <DashboardToolbar
      title="Summary"
      days={days}
      onDays={setDays}
      onRefresh={() => void refresh()}
      refreshing={refreshing}
      updated={updated}
    />
  );

  if (summary.isPending) {
    return (
      <div>
        {toolbar}
        <LoadingState label="Loading summary" />
      </div>
    );
  }
  if (summary.isError) {
    return (
      <div>
        {toolbar}
        <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
      </div>
    );
  }

  const data = summary.data.data;
  return (
    <div>
      {toolbar}
      <SummaryCards summary={data} days={days} />

      <Section title="Daily revenue" hint="Completed sales per day; voided sales are left out.">
        <div className="card p-4">
          <Suspense fallback={<LoadingState label="Loading chart" />}>
            <DailyRevenueChart summaries={[data]} />
          </Suspense>
        </div>
      </Section>

      <Section title="Top 5 products" hint={`By units sold in the last ${days} days.`}>
        <div className="card p-4">
          <TopProductsTable products={data.top_products} />
        </div>
      </Section>
    </div>
  );
}
