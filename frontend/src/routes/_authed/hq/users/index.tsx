import { createFileRoute } from '@tanstack/react-router';
import { Users } from 'lucide-react';
import { userListQuery } from '@/features/users/queries';
import { userSearchSchema } from '@/features/users/schemas';
import { requirePermission } from '@/lib/guards';
import { HQ_SCOPE } from '@/lib/scope';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { UsersPage } from '@/pages/UsersPage/UsersPage';

const PAGE_SIZE = 20;

export const Route = createFileRoute('/_authed/hq/users/')({
  validateSearch: (search) => userSearchSchema.parse(search),
  staticData: { permission: PERM.HQ_USERS_MANAGE, nav: { label: 'Users', order: 3, icon: Users } },
  beforeLoad: () => requirePermission(PERM.HQ_USERS_MANAGE),
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => {
    void queryClient.prefetchQuery(userListQuery(HQ_SCOPE, { ...deps, limit: PAGE_SIZE }));
  },
  component: UsersPage,
});
