import { createFileRoute } from '@tanstack/react-router';
import { Boxes } from 'lucide-react';
import { stockListQuery } from '@/features/inventory/queries';
import { inventorySearchSchema } from '@/features/inventory/schemas';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { InventoryPage } from '@/pages/InventoryPage/InventoryPage';

const PAGE_SIZE = 20;

export const Route = createFileRoute('/_authed/outlet/$outletSlug/inventory/')({
  validateSearch: (search) => inventorySearchSchema.parse(search),
  staticData: { permission: PERM.INVENTORY_VIEW, nav: { label: 'Inventory', order: 3, icon: Boxes } },
  beforeLoad: () => requirePermission(PERM.INVENTORY_VIEW),
  loaderDeps: ({ search }) => search,
  // Warm the cache so the list is usually ready when the page renders; errors surface in the page itself.
  loader: ({ params, deps }) => {
    void queryClient.prefetchQuery(stockListQuery(params.outletSlug, { ...deps, limit: PAGE_SIZE }));
  },
  component: InventoryPage,
});
