import { createFileRoute } from '@tanstack/react-router';
import { ScrollText } from 'lucide-react';
import { auditListQuery } from '@/features/audit/queries';
import { auditSearchSchema } from '@/features/audit/schemas';
import { requirePermission } from '@/lib/guards';
import { HQ_SCOPE } from '@/lib/scope';
import { PERM } from '@/lib/permissions';
import { queryClient } from '@/lib/queryClient';
import { AuditLogPage } from '@/pages/AuditLogPage/AuditLogPage';

const PAGE_SIZE = 25;

export const Route = createFileRoute('/_authed/hq/audit/')({
  validateSearch: (search) => auditSearchSchema.parse(search),
  staticData: { permission: PERM.AUDIT_VIEW_ALL, nav: { label: 'Audit log', order: 5, icon: ScrollText } },
  beforeLoad: () => requirePermission(PERM.AUDIT_VIEW_ALL),
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => {
    void queryClient.prefetchQuery(auditListQuery(HQ_SCOPE, { ...deps, limit: PAGE_SIZE }));
  },
  component: AuditLogPage,
});
