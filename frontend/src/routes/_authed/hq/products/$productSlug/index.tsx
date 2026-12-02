import { createFileRoute } from '@tanstack/react-router';
import { productQuery } from '@/features/products/queries';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { ProductDetailPage } from '@/pages/ProductDetailPage/ProductDetailPage';

export const Route = createFileRoute('/_authed/hq/products/$productSlug/')({
  beforeLoad: () => requirePermission(PERM.CATALOG_MANAGE),
  loader: ({ params }) => {
    void queryClient.prefetchQuery(productQuery(params.productSlug));
  },
  component: ProductDetailPage,
});
