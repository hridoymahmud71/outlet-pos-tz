import { createFileRoute } from '@tanstack/react-router';
import { ShieldCheck } from 'lucide-react';
import { rolesQuery } from '@/features/roles/queries';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { outletScope } from '@/lib/scope';
import { OutletRolesPage } from '@/pages/OutletRolesPage/OutletRolesPage';

export const Route = createFileRoute('/_authed/outlet/$outletSlug/roles/')({
  staticData: { permission: PERM.OUTLET_ROLES_MANAGE, nav: { label: 'Roles', order: 6, icon: ShieldCheck } },
  beforeLoad: () => requirePermission(PERM.OUTLET_ROLES_MANAGE),
  loader: ({ params }) => {
    void queryClient.prefetchQuery(rolesQuery(outletScope(params.outletSlug)));
  },
  component: OutletRolesPage,
});
