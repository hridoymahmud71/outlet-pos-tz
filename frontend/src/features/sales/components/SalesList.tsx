import { EmptyState, ErrorState, LoadingState } from '@/components/common/PageStates';
import { Pagination } from '@/components/common/Pagination';
import { useSaleList } from '../hooks';
import type { SaleFilters } from '../schemas';
import { SalesTable } from './SalesTable';

const PAGE_SIZE = 20;

interface Props {
  outletSlug: string;
  filters: SaleFilters;
  onPage: (page: number) => void;
}

/** Fetches one page of sales and decides what to show: loading, error, empty or the table. */
export function SalesList({ outletSlug, filters, onPage }: Props) {
  const sales = useSaleList(outletSlug, { ...filters, limit: PAGE_SIZE });

  if (sales.isPending) return <LoadingState label="Loading sales" />;
  if (sales.isError) return <ErrorState error={sales.error} onRetry={() => void sales.refetch()} />;
  if (sales.data.items.length === 0) {
    return <EmptyState title="No sales found">Try other filters, or make a sale at the till.</EmptyState>;
  }
  return (
    <>
      <SalesTable outletSlug={outletSlug} sales={sales.data.items} />
      <Pagination meta={sales.data.meta} onPage={onPage} />
    </>
  );
}
