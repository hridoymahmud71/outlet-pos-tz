import { useCallback, useEffect, useMemo, useRef } from 'react';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/PageStates';
import { Button } from '@/components/ui/Button';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { useOnVisible } from '@/hooks/useOnVisible';
import type { OutletAssignment } from '@/types/api';
import { useCatalog, useCatalogCategories, usePosCart, useSyncCartStock } from '../hooks';
import type { PosFilters } from '../schemas';
import { ProductTile } from './ProductTile';

interface Props {
  outletSlug: string;
  filters: PosFilters;
  onFilters: (patch: Partial<PosFilters>) => void;
  onAdd: (item: OutletAssignment) => void;
}

const ALL = 'all';

/**
 * The products of the till. Nothing is filtered in the browser: search, category and every further
 * page are asked of the server, so an outlet with hundreds of products works the same as a small one.
 */
export function PosCatalog({ outletSlug, filters, onFilters, onAdd }: Props) {
  const categories = useCatalogCategories(outletSlug);
  // A category in the address bar that has nothing to sell any more is ignored.
  const known = categories.data;
  const category = filters.category && (!known || known.includes(filters.category)) ? filters.category : undefined;

  const catalog = useCatalog(outletSlug, { search: filters.search, category });
  const items = useMemo(() => catalog.data?.pages.flatMap((page) => page.items) ?? [], [catalog.data]);
  const total = catalog.data?.pages.at(-1)?.meta.totalItems ?? 0;
  useSyncCartStock(outletSlug, items);
  const inCart = new Map(usePosCart(outletSlug).active.lines.map((line) => [line.product_slug, line.quantity]));

  const { fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } = catalog;
  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage]);

  // As the end of the list scrolls into view, bring the next page (the button does the same by hand).
  const end = useRef<HTMLDivElement>(null);
  useOnVisible(end, loadMore, hasNextPage && !isFetchingNextPage && !isFetchNextPageError);

  // A new search or category starts at the top of the list.
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (grid.current?.parentElement) grid.current.parentElement.scrollTop = 0;
  }, [filters.search, category]);

  if (catalog.isPending) return <LoadingState label="Loading products" />;
  // Only a failure with nothing to show is a full error; a failed next page keeps the loaded products.
  if (catalog.isError && !catalog.data) {
    return <ErrorState error={catalog.error} onRetry={() => void catalog.refetch()} />;
  }

  const unfiltered = !filters.search && !category;
  if (items.length === 0 && unfiltered) {
    return (
      <EmptyState title="Nothing to sell yet">No products are assigned to this outlet, or none is on sale.</EmptyState>
    );
  }

  const tabs: TabItem[] = [{ id: ALL, label: 'All' }, ...(known ?? []).map((name) => ({ id: name, label: name }))];

  return (
    // The tabs stay put and only the products scroll; the padding leaves room for the hover lift and shadow.
    <Tabs
      items={tabs}
      value={category ?? ALL}
      onChange={(id) => onFilters({ category: id === ALL ? undefined : id })}
      className="flex min-h-0 flex-1 flex-col"
      panelClassName="min-h-0 flex-1 overflow-y-auto p-1 pt-4"
    >
      {items.length === 0 ? (
        <EmptyState title="No products found">Try another search or category.</EmptyState>
      ) : (
        <div ref={grid}>
          <div className="pos-grid">
            {items.map((item) => (
              <ProductTile key={item.product_slug} item={item} inCart={inCart.get(item.product_slug)} onAdd={onAdd} />
            ))}
          </div>
          <div className="flex flex-col items-center gap-2 py-4">
            <p className="text-xs text-muted">
              Showing {items.length} of {total}
            </p>
            {isFetchNextPageError && (
              <p role="alert" className="text-sm text-danger">
                Could not load more products.
              </p>
            )}
            {hasNextPage && (
              <Button variant="outline" loading={isFetchingNextPage} onClick={loadMore}>
                {isFetchNextPageError ? 'Try again' : 'Show more products'}
              </Button>
            )}
            <div ref={end} aria-hidden className="h-px w-full" />
          </div>
        </div>
      )}
    </Tabs>
  );
}
