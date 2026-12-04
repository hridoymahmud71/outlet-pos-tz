import { createFileRoute } from '@tanstack/react-router';
import { ScrollText } from 'lucide-react';
import { auditListQuery } from '@/features/audit/queries';
import { outletAuditSearchSchema } from '@/features/audit/schemas';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { outletScope } from '@/lib/scope';
import { OutletAuditPage } from '@/pages/OutletAuditPage/OutletAuditPage';

const PAGE_SIZE = 25;

export const Route = createFileRoute('/_authed/outlet/$outletSlug/audit/')({
  validateSearch: (search) => outletAuditSearchSchema.parse(search),
  staticData: { permission: PERM.OUTLET_AUDIT_VIEW, nav: { label: 'Audit log', order: 7, icon: ScrollText } },
  beforeLoad: () => requirePermission(PERM.OUTLET_AUDIT_VIEW),
  // The router also passes address-bar keys the schema drops (an outlet or head-office filter): apply the schema again.
  loaderDeps: ({ search }) => outletAuditSearchSchema.parse(search),
  // Warm the cache so the list is usually ready when the page renders; errors surface in the page itself.
  loader: ({ params, deps }) => {
    void queryClient.prefetchQuery(auditListQuery(outletScope(params.outletSlug), { ...deps, limit: PAGE_SIZE }));
  },
  component: OutletAuditPage,
});
