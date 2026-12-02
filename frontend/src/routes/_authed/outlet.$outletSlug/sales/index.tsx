import { createFileRoute } from '@tanstack/react-router';
import { Receipt } from 'lucide-react';
import { saleListQuery } from '@/features/sales/queries';
import { saleSearchSchema } from '@/features/sales/schemas';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { SalesPage } from '@/pages/SalesPage/SalesPage';

const PAGE_SIZE = 20;

export const Route = createFileRoute('/_authed/outlet/$outletSlug/sales/')({
  validateSearch: (search) => saleSearchSchema.parse(search),
  staticData: { permission: PERM.SALES_VIEW, nav: { label: 'Sales', order: 2, icon: Receipt } },
  beforeLoad: () => requirePermission(PERM.SALES_VIEW),
  loaderDeps: ({ search }) => search,
  // Warm the cache so the list is usually ready when the page renders; errors surface in the page itself.
  loader: ({ params, deps }) => {
    void queryClient.prefetchQuery(saleListQuery(params.outletSlug, { ...deps, limit: PAGE_SIZE }));
  },
  component: SalesPage,
});
