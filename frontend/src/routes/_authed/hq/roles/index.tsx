import { createFileRoute } from '@tanstack/react-router';
import { ShieldCheck } from 'lucide-react';
import { rolesQuery } from '@/features/roles/queries';
import { requirePermission } from '@/lib/guards';
import { HQ_SCOPE } from '@/lib/scope';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { RolesPage } from '@/pages/RolesPage/RolesPage';

export const Route = createFileRoute('/_authed/hq/roles/')({
  staticData: { permission: PERM.HQ_ROLES_MANAGE, nav: { label: 'Roles', order: 4, icon: ShieldCheck } },
  beforeLoad: () => requirePermission(PERM.HQ_ROLES_MANAGE),
  loader: () => {
    void queryClient.prefetchQuery(rolesQuery(HQ_SCOPE));
  },
  component: RolesPage,
});
