import { createFileRoute } from '@tanstack/react-router';
import { LayoutDashboard } from 'lucide-react';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { DashboardPage } from '@/pages/DashboardPage/DashboardPage';

export const Route = createFileRoute('/_authed/hq/dashboard/')({
  staticData: { permission: PERM.REPORTS_VIEW_ALL, nav: { label: 'Dashboard', order: 1, icon: LayoutDashboard } },
  beforeLoad: () => requirePermission(PERM.REPORTS_VIEW_ALL),
  component: DashboardPage,
});
