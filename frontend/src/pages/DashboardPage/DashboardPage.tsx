import { usePageTitle } from '@/hooks/usePageTitle';

export function DashboardPage() {
  usePageTitle('Dashboard');
  return <h2 className="page-title">Dashboard</h2>;
}
