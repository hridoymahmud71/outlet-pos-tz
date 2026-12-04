import { createFileRoute } from '@tanstack/react-router';
import { Store } from 'lucide-react';
import { OUTLET_PAGE_SIZE } from '@/features/outlets/components/OutletsList';
import { outletListQuery } from '@/features/outlets/queries';
import { outletSearchSchema } from '@/features/outlets/schemas';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { OutletsPage } from '@/pages/OutletsPage/OutletsPage';

export const Route = createFileRoute('/_authed/hq/outlets/')({
  validateSearch: (search) => outletSearchSchema.parse(search),
  staticData: { permission: PERM.OUTLETS_MANAGE, nav: { label: 'Outlets', order: 3, icon: Store } },
  beforeLoad: () => requirePermission(PERM.OUTLETS_MANAGE),
  loaderDeps: ({ search }) => search,
  // Warm the cache so the list is usually ready when the page renders; errors surface in the page itself.
  loader: ({ deps }) => {
    void queryClient.prefetchQuery(outletListQuery({ ...deps, limit: OUTLET_PAGE_SIZE }));
  },
  component: OutletsPage,
});
