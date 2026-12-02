import { createFileRoute } from '@tanstack/react-router';
import { saleQuery } from '@/features/sales/queries';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { SaleDetailPage } from '@/pages/SaleDetailPage/SaleDetailPage';

export const Route = createFileRoute('/_authed/outlet/$outletSlug/sales/$receiptNo/')({
  beforeLoad: () => requirePermission(PERM.SALES_VIEW),
  loader: ({ params }) => {
    // Only a real receipt number is worth a request; the page itself explains anything else.
    if (/^\d+$/.test(params.receiptNo)) {
      void queryClient.prefetchQuery(saleQuery(params.outletSlug, Number(params.receiptNo)));
    }
  },
  component: SaleDetailPage,
});
