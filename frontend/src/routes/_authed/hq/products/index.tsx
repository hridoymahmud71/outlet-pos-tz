import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Package, Plus } from 'lucide-react';
import { z } from 'zod';
import { listProducts } from '@/api/products';
import { useDebouncedField } from '@/hooks/useDebouncedField';
import { formatMoney } from '@/lib/format';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { PRODUCT_STATUS_LABEL, PRODUCT_TRANSITIONS } from '@/lib/status';
import type { Product } from '@/types/api';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/PageStates';
import { Pagination } from '@/components/common/Pagination';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { ChangeStatusDialog } from './-components/ChangeStatusDialog';
import { ProductFormDialog } from './-components/ProductFormDialog';

const STATUSES = ['UPCOMING', 'ACTIVE', 'INACTIVE', 'DISCONTINUED', 'all'] as const;

/** Filters live in the URL, so a page can be bookmarked and the back button works. */
const searchSchema = z.object({
  page: z.coerce.number().int().min(1).optional().catch(undefined),
  search: z.string().optional().catch(undefined),
  category: z.string().optional().catch(undefined),
  status: z.enum(STATUSES).optional().catch(undefined),
});

export const Route = createFileRoute('/_authed/hq/products/')({
  validateSearch: (search) => searchSchema.parse(search),
  staticData: { permission: PERM.CATALOG_MANAGE, nav: { label: 'Products', order: 2, icon: Package } },
  beforeLoad: () => requirePermission(PERM.CATALOG_MANAGE),
  component: ProductsPage,
});

function ProductsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [statusFor, setStatusFor] = useState<Product | null>(null);

  const setFilter = (patch: Partial<z.infer<typeof searchSchema>>) =>
    void navigate({ search: (prev) => ({ ...prev, page: undefined, ...patch }), replace: true });
  const [searchText, setSearchText] = useDebouncedField(search.search, (search) => setFilter({ search }));
  const [categoryText, setCategoryText] = useDebouncedField(search.category, (category) => setFilter({ category }));

  const params = { page: search.page, limit: 20, search: search.search, category: search.category, status: search.status };
  const products = useQuery({
    queryKey: ['products', params],
    queryFn: () => listProducts(params),
    placeholderData: keepPreviousData,
  });

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="page-title">Products</h2>
        <Button onClick={() => setEditing('new')}>
          <Plus className="size-4" /> New product
        </Button>
      </div>

      <div className="toolbar">
        <div className="min-w-48 flex-1">
          <label htmlFor="product-search" className="field-label">
            Search
          </label>
          <input
            id="product-search"
            type="search"
            className="input"
            placeholder="Name, SKU or barcode"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
        </div>
        <div className="w-40">
          <label htmlFor="product-category" className="field-label">
            Category
          </label>
          <input
            id="product-category"
            className="input"
            value={categoryText}
            onChange={(event) => setCategoryText(event.target.value)}
          />
        </div>
        <Select
          label="Status"
          className="w-44"
          value={search.status ?? ''}
          onChange={(event) => setFilter({ status: (event.target.value || undefined) as never })}
        >
          <option value="">Not discontinued</option>
          <option value="all">All</option>
          {STATUSES.filter((s) => s !== 'all').map((s) => (
            <option key={s} value={s}>
              {PRODUCT_STATUS_LABEL[s]}
            </option>
          ))}
        </Select>
      </div>

      {products.isPending ? (
        <LoadingState label="Loading products" />
      ) : products.isError ? (
        <ErrorState error={products.error} onRetry={() => void products.refetch()} />
      ) : products.data.items.length === 0 ? (
        <EmptyState title="No products found">Try other filters, or create a product.</EmptyState>
      ) : (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="hidden md:table-cell">Category</th>
                  <th className="text-right">Price</th>
                  <th>Status</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {products.data.items.map((product) => (
                  <tr key={product.slug}>
                    <td>
                      <div className="font-medium">{product.name}</div>
                      <div className="text-xs text-muted">
                        {product.sku}
                        {product.barcode ? ` · ${product.barcode}` : ''}
                      </div>
                    </td>
                    <td className="hidden md:table-cell">{product.category}</td>
                    <td className="text-right tabular-nums">{formatMoney(product.base_price)}</td>
                    <td>
                      <StatusBadge status={product.status} />
                    </td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" onClick={() => setEditing(product)}>
                          Edit
                        </Button>
                        {PRODUCT_TRANSITIONS[product.status].length > 0 && (
                          <Button variant="ghost" onClick={() => setStatusFor(product)}>
                            Status
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={products.data.meta} onPage={(page) => void navigate({ search: (p) => ({ ...p, page }) })} />
        </>
      )}

      <ProductFormDialog
        open={editing !== null}
        product={editing && editing !== 'new' ? editing : undefined}
        onClose={() => setEditing(null)}
      />
      <ChangeStatusDialog product={statusFor} onClose={() => setStatusFor(null)} />
    </div>
  );
}
