import { EmptyState, ErrorState, LoadingState } from '@/components/common/PageStates';
import { Pagination } from '@/components/common/Pagination';
import type { Outlet } from '@/types/api';
import { useOutletList } from '../hooks';
import type { OutletFilters } from '../schemas';
import { OutletsTable } from './OutletsTable';

export const OUTLET_PAGE_SIZE = 20;

interface Props {
  filters: OutletFilters;
  onPage: (page: number) => void;
  onRename: (outlet: Outlet) => void;
  onChangeStatus: (outlet: Outlet) => void;
}

/** Fetches the list and decides what to show: loading, error, empty or the table. */
export function OutletsList({ filters, onPage, onRename, onChangeStatus }: Props) {
  const outlets = useOutletList({ ...filters, limit: OUTLET_PAGE_SIZE });

  if (outlets.isPending) return <LoadingState label="Loading outlets" />;
  if (outlets.isError) return <ErrorState error={outlets.error} onRetry={() => void outlets.refetch()} />;
  if (outlets.data.items.length === 0) {
    return <EmptyState title="No outlets found">Try other filters, or create an outlet.</EmptyState>;
  }
  return (
    <>
      <OutletsTable outlets={outlets.data.items} onRename={onRename} onChangeStatus={onChangeStatus} />
      <Pagination meta={outlets.data.meta} onPage={onPage} />
    </>
  );
}
