import { EmptyState, ErrorState, LoadingState } from '@/components/common/PageStates';
import { Pagination } from '@/components/common/Pagination';
import { useAuditList } from '../hooks';
import type { AuditFilters } from '../schemas';
import { AuditTable } from './AuditTable';

const PAGE_SIZE = 25;

interface Props {
  filters: AuditFilters;
  onPage: (page: number) => void;
}

/** Fetches the trail and decides what to show: loading, error, empty or the table. */
export function AuditList({ filters, onPage }: Props) {
  const entries = useAuditList({ ...filters, limit: PAGE_SIZE });

  if (entries.isPending) return <LoadingState label="Loading audit log" />;
  if (entries.isError) return <ErrorState error={entries.error} onRetry={() => void entries.refetch()} />;
  if (entries.data.items.length === 0) {
    return <EmptyState title="No events found">Try other filters.</EmptyState>;
  }
  return (
    <>
      <AuditTable entries={entries.data.items} />
      <Pagination meta={entries.data.meta} onPage={onPage} />
    </>
  );
}
