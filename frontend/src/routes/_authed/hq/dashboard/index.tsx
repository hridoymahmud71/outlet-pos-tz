import { createFileRoute } from '@tanstack/react-router';
import { LayoutDashboard } from 'lucide-react';
import { lastDays } from '@/features/reports/dates';
import { revenueQuery, topProductsQuery } from '@/features/reports/queries';
import { DEFAULT_DAYS, dashboardSearchSchema } from '@/features/reports/schemas';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { DashboardPage } from '@/pages/DashboardPage/DashboardPage';

export const Route = createFileRoute('/_authed/hq/dashboard/')({
  validateSearch: (search) => dashboardSearchSchema.parse(search),
  staticData: { permission: PERM.REPORTS_VIEW_ALL, nav: { label: 'Dashboard', order: 1, icon: LayoutDashboard } },
  beforeLoad: () => requirePermission(PERM.REPORTS_VIEW_ALL),
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => {
    const range = lastDays(deps.days ?? DEFAULT_DAYS);
    void queryClient.prefetchQuery(revenueQuery(range));
    void queryClient.prefetchQuery(topProductsQuery(range));
  },
  component: DashboardPage,
});
