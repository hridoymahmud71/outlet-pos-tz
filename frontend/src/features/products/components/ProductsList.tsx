import { EmptyState, ErrorState, LoadingState } from '@/components/common/PageStates';
import { Pagination } from '@/components/common/Pagination';
import type { Product } from '@/types/api';
import { useProductList } from '../hooks';
import type { ProductFilters } from '../schemas';
import { ProductsTable } from './ProductsTable';

const PAGE_SIZE = 20;

interface Props {
  filters: ProductFilters;
  onPage: (page: number) => void;
  onEdit: (product: Product) => void;
  onChangeStatus: (product: Product) => void;
}

/** Fetches the list and decides what to show: loading, error, empty or the table. */
export function ProductsList({ filters, onPage, onEdit, onChangeStatus }: Props) {
  const products = useProductList({ ...filters, limit: PAGE_SIZE });

  if (products.isPending) return <LoadingState label="Loading products" />;
  if (products.isError) return <ErrorState error={products.error} onRetry={() => void products.refetch()} />;
  if (products.data.items.length === 0) {
    return <EmptyState title="No products found">Try other filters, or create a product.</EmptyState>;
  }
  return (
    <>
      <ProductsTable products={products.data.items} onEdit={onEdit} onChangeStatus={onChangeStatus} />
      <Pagination meta={products.data.meta} onPage={onPage} />
    </>
  );
}
