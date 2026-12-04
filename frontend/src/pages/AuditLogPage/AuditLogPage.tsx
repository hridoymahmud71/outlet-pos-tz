import { AuditList } from '@/features/audit/components/AuditList';
import { AuditToolbar } from '@/features/audit/components/AuditToolbar';
import { usePageTitle } from '@/hooks/usePageTitle';
import { HQ_SCOPE } from '@/lib/scope';
import { useAuditLogPage } from './auditLog.context';
import { AuditLogProvider } from './AuditLogProvider';

export function AuditLogPage() {
  usePageTitle('Audit log');
  return (
    <AuditLogProvider>
      <AuditLogContent />
    </AuditLogProvider>
  );
}

/** Wires the page context to the feature components. */
function AuditLogContent() {
  const { filters, setFilters, setPage } = useAuditLogPage();
  return (
    <div>
      <AuditToolbar scope={HQ_SCOPE} filters={filters} onFilters={setFilters} />
      <AuditList scope={HQ_SCOPE} filters={filters} onPage={setPage} />
    </div>
  );
}
