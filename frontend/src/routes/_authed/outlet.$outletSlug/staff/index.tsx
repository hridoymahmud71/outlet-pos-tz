import { createFileRoute } from '@tanstack/react-router';
import { UserCog } from 'lucide-react';
import { userListQuery } from '@/features/users/queries';
import { userSearchSchema } from '@/features/users/schemas';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { outletScope } from '@/lib/scope';
import { StaffPage } from '@/pages/StaffPage/StaffPage';

const PAGE_SIZE = 20;

export const Route = createFileRoute('/_authed/outlet/$outletSlug/staff/')({
  validateSearch: (search) => userSearchSchema.parse(search),
  staticData: { permission: PERM.OUTLET_USERS_MANAGE, nav: { label: 'Staff', order: 5, icon: UserCog } },
  beforeLoad: () => requirePermission(PERM.OUTLET_USERS_MANAGE),
  loaderDeps: ({ search }) => search,
  // Warm the cache so the list is usually ready when the page renders; errors surface in the page itself.
  loader: ({ params, deps }) => {
    void queryClient.prefetchQuery(userListQuery(outletScope(params.outletSlug), { ...deps, limit: PAGE_SIZE }));
  },
  component: StaffPage,
});
