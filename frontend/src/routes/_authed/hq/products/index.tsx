import { createFileRoute } from '@tanstack/react-router';
import { Package } from 'lucide-react';
import { productListQuery } from '@/features/products/queries';
import { productSearchSchema } from '@/features/products/schemas';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { ProductsPage } from '@/pages/ProductsPage/ProductsPage';

const PAGE_SIZE = 20;

export const Route = createFileRoute('/_authed/hq/products/')({
  validateSearch: (search) => productSearchSchema.parse(search),
  staticData: { permission: PERM.CATALOG_MANAGE, nav: { label: 'Products', order: 2, icon: Package } },
  beforeLoad: () => requirePermission(PERM.CATALOG_MANAGE),
  loaderDeps: ({ search }) => search,
  // Warm the cache so the list is usually ready when the page renders; errors surface in the page itself.
  loader: ({ deps }) => {
    void queryClient.prefetchQuery(productListQuery({ ...deps, limit: PAGE_SIZE }));
  },
  component: ProductsPage,
});
