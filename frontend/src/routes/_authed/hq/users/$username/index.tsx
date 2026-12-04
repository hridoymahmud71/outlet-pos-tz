import { createFileRoute } from '@tanstack/react-router';
import { userQuery } from '@/features/users/queries';
import { requirePermission } from '@/lib/guards';
import { HQ_SCOPE } from '@/lib/scope';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { UserDetailPage } from '@/pages/UserDetailPage/UserDetailPage';

export const Route = createFileRoute('/_authed/hq/users/$username/')({
  beforeLoad: () => requirePermission(PERM.HQ_USERS_MANAGE),
  loader: ({ params }) => {
    void queryClient.prefetchQuery(userQuery(HQ_SCOPE, params.username));
  },
  component: UserDetailPage,
});
