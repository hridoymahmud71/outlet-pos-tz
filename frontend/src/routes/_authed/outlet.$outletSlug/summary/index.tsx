import { createFileRoute } from '@tanstack/react-router';
import { ChartColumn } from 'lucide-react';
import { lastDays } from '@/features/reports/dates';
import { outletSummaryQuery } from '@/features/reports/queries';
import { DEFAULT_DAYS, dashboardSearchSchema } from '@/features/reports/schemas';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { OutletSummaryPage } from '@/pages/OutletSummaryPage/OutletSummaryPage';

// Outlet staff hold outlet.reports.view; HQ staff with reports.view_all may read any outlet's summary too.
const WHO = [PERM.OUTLET_REPORTS_VIEW, PERM.REPORTS_VIEW_ALL];

export const Route = createFileRoute('/_authed/outlet/$outletSlug/summary/')({
  validateSearch: (search) => dashboardSearchSchema.parse(search),
  staticData: { permission: WHO, nav: { label: 'Summary', order: 4, icon: ChartColumn } },
  beforeLoad: () => requirePermission(WHO),
  loaderDeps: ({ search }) => search,
  // Warm the cache so the numbers are usually there when the page renders; errors surface in the page itself.
  loader: ({ params, deps }) => {
    void queryClient.prefetchQuery(outletSummaryQuery(params.outletSlug, lastDays(deps.days ?? DEFAULT_DAYS)));
  },
  component: OutletSummaryPage,
});
