import { createFileRoute } from '@tanstack/react-router';
import { ShoppingCart } from 'lucide-react';
import { catalogQuery } from '@/features/pos/queries';
import { posSearchSchema } from '@/features/pos/schemas';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { PosPage } from '@/pages/PosPage/PosPage';

export const Route = createFileRoute('/_authed/outlet/$outletSlug/pos/')({
  validateSearch: (search) => posSearchSchema.parse(search),
  staticData: { permission: PERM.POS_SELL, nav: { label: 'Point of sale', order: 1, icon: ShoppingCart } },
  beforeLoad: () => requirePermission(PERM.POS_SELL),
  // Warm the cache so the tiles are usually there when the page renders; errors surface in the page itself.
  loader: ({ params }) => {
    void queryClient.prefetchQuery(catalogQuery(params.outletSlug));
  },
  component: PosPage,
});
