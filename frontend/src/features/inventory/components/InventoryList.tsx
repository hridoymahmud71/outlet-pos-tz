import { EmptyState, ErrorState, LoadingState } from '@/components/common/PageStates';
import { Pagination } from '@/components/common/Pagination';
import type { StockItem } from '@/types/api';
import { useStockList } from '../hooks';
import type { InventoryFilters } from '../schemas';
import { InventoryTable } from './InventoryTable';

const PAGE_SIZE = 20;

interface Props {
  outletSlug: string;
  filters: InventoryFilters;
  canManage: boolean;
  onPage: (page: number) => void;
  onAdjust: (item: StockItem) => void;
  onThreshold: (item: StockItem) => void;
}

/** Fetches one page of stock and decides what to show: loading, error, empty or the table. */
export function InventoryList({ outletSlug, filters, canManage, onPage, onAdjust, onThreshold }: Props) {
  const stock = useStockList(outletSlug, { ...filters, limit: PAGE_SIZE });

  if (stock.isPending) return <LoadingState label="Loading stock" />;
  if (stock.isError) return <ErrorState error={stock.error} onRetry={() => void stock.refetch()} />;
  if (stock.data.items.length === 0) {
    return (
      <EmptyState title="No products found">
        Try other filters. Products appear here once HQ assigns them to this outlet.
      </EmptyState>
    );
  }
  return (
    <>
      <InventoryTable items={stock.data.items} canManage={canManage} onAdjust={onAdjust} onThreshold={onThreshold} />
      <Pagination meta={stock.data.meta} onPage={onPage} />
    </>
  );
}
