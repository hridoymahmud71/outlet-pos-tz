import { AuditList } from '@/features/audit/components/AuditList';
import { AuditToolbar } from '@/features/audit/components/AuditToolbar';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useOutletAuditPage } from './outletAudit.context';
import { OutletAuditProvider } from './OutletAuditProvider';

export function OutletAuditPage() {
  usePageTitle('Audit log');
  return (
    <OutletAuditProvider>
      <OutletAuditContent />
    </OutletAuditProvider>
  );
}

/** Wires the page context to the same feature components head office's audit page uses. */
function OutletAuditContent() {
  const { scope, filters, setFilters, setPage } = useOutletAuditPage();
  return (
    <div>
      <AuditToolbar scope={scope} filters={filters} onFilters={setFilters} />
      <AuditList scope={scope} filters={filters} onPage={setPage} />
    </div>
  );
}
