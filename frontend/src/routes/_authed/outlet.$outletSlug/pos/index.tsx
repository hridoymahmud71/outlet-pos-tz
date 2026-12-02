import { createFileRoute } from '@tanstack/react-router';
import { ShoppingCart } from 'lucide-react';
import { catalogQuery, categoriesQuery } from '@/features/pos/queries';
import { posSearchSchema } from '@/features/pos/schemas';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { PosPage } from '@/pages/PosPage/PosPage';

export const Route = createFileRoute('/_authed/outlet/$outletSlug/pos/')({
  validateSearch: (search) => posSearchSchema.parse(search),
  staticData: { permission: PERM.POS_SELL, nav: { label: 'Point of sale', order: 1, icon: ShoppingCart } },
  beforeLoad: () => requirePermission(PERM.POS_SELL),
  loaderDeps: ({ search }) => search,
  // Warm the cache with the first page and the tabs, so the tiles are usually there when the page
  // renders; errors surface in the page itself.
  loader: ({ params, deps }) => {
    void queryClient.prefetchInfiniteQuery(
      catalogQuery(params.outletSlug, { search: deps.search, category: deps.category })
    );
    void queryClient.prefetchQuery(categoriesQuery(params.outletSlug));
  },
  component: PosPage,
});
