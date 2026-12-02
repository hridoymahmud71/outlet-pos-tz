import { Plus } from 'lucide-react';
import { useDebouncedField } from '@/hooks/useDebouncedField';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { PRODUCT_FILTER_STATUSES, type ProductFilters } from '../schemas';
import { PRODUCT_STATUS_LABEL } from '../status';

interface Props {
  filters: ProductFilters;
  onFilters: (patch: Partial<ProductFilters>) => void;
  onCreate: () => void;
}

/** Search, category and status filters plus the "new product" action. */
export function ProductsToolbar({ filters, onFilters, onCreate }: Props) {
  const [searchText, setSearchText] = useDebouncedField(filters.search, (search) => onFilters({ search }));
  const [categoryText, setCategoryText] = useDebouncedField(filters.category, (category) => onFilters({ category }));

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="page-title">Products</h2>
        <Button onClick={onCreate}>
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
          value={filters.status ?? ''}
          onChange={(event) =>
            onFilters({ status: PRODUCT_FILTER_STATUSES.find((status) => status === event.target.value) })
          }
        >
          <option value="">Not discontinued</option>
          <option value="all">All</option>
          {PRODUCT_FILTER_STATUSES.filter((status) => status !== 'all').map((status) => (
            <option key={status} value={status}>
              {PRODUCT_STATUS_LABEL[status]}
            </option>
          ))}
        </Select>
      </div>
    </>
  );
}
