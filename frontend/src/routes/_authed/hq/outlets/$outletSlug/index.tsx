import { createFileRoute } from '@tanstack/react-router';
import { outletQuery } from '@/features/outlets/queries';
import { detailSearchSchema } from '@/features/outlets/schemas';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { OutletDetailPage } from '@/pages/OutletDetailPage/OutletDetailPage';

export const Route = createFileRoute('/_authed/hq/outlets/$outletSlug/')({
  validateSearch: (search) => detailSearchSchema.parse(search),
  beforeLoad: () => requirePermission(PERM.OUTLETS_MANAGE),
  loader: ({ params }) => {
    void queryClient.prefetchQuery(outletQuery(params.outletSlug));
  },
  component: OutletDetailPage,
});
