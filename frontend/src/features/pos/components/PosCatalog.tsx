import { EmptyState, ErrorState, LoadingState } from '@/components/common/PageStates';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import type { OutletAssignment } from '@/types/api';
import { useCatalog, usePosCart, useSyncCartStock } from '../hooks';
import type { PosFilters } from '../schemas';
import { ProductTile } from './ProductTile';

interface Props {
  outletSlug: string;
  filters: PosFilters;
  onFilters: (patch: Partial<PosFilters>) => void;
  onAdd: (item: OutletAssignment) => void;
}

const ALL = 'all';

/** Fetches what the till can sell and shows category tabs and the product tiles. */
export function PosCatalog({ outletSlug, filters, onFilters, onAdd }: Props) {
  // The tabs always come from the whole catalog, so searching never makes them disappear.
  const whole = useCatalog(outletSlug);
  const found = useCatalog(outletSlug, filters.search ?? '');
  useSyncCartStock(outletSlug, whole.data);
  const inCart = new Map(usePosCart(outletSlug).active.lines.map((line) => [line.product_slug, line.quantity]));

  if (found.isPending || whole.isPending) return <LoadingState label="Loading products" />;
  if (found.isError) return <ErrorState error={found.error} onRetry={() => void found.refetch()} />;
  if (whole.isError) return <ErrorState error={whole.error} onRetry={() => void whole.refetch()} />;

  const categories = [...new Set(whole.data.map((item) => item.category))].sort((a, b) => a.localeCompare(b));
  const tabs: TabItem[] = [{ id: ALL, label: 'All' }, ...categories.map((category) => ({ id: category, label: category }))];
  const current = filters.category && categories.includes(filters.category) ? filters.category : ALL;
  const shown = current === ALL ? found.data : found.data.filter((item) => item.category === current);

  if (whole.data.length === 0) {
    return (
      <EmptyState title="Nothing to sell yet">No products are assigned to this outlet, or none is on sale.</EmptyState>
    );
  }

  return (
    // The tabs stay put and only the products scroll; the padding leaves room for the hover lift and shadow.
    <Tabs
      items={tabs}
      value={current}
      onChange={(id) => onFilters({ category: id === ALL ? undefined : id })}
      className="flex min-h-0 flex-1 flex-col"
      panelClassName="min-h-0 flex-1 overflow-y-auto p-1 pt-4"
    >
      {shown.length === 0 ? (
        <EmptyState title="No products found">Try another search or category.</EmptyState>
      ) : (
        <div className="pos-grid">
          {shown.map((item) => (
            <ProductTile key={item.product_slug} item={item} inCart={inCart.get(item.product_slug)} onAdd={onAdd} />
          ))}
        </div>
      )}
    </Tabs>
  );
}
