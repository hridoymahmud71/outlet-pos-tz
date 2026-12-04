import { useDebouncedField } from '@/hooks/useDebouncedField';
import { Select } from '@/components/ui/Select';
import type { InventoryFilters } from '../schemas';

interface Props {
  filters: InventoryFilters;
  onFilters: (patch: Partial<InventoryFilters>) => void;
}

/** Search and the stock-level filter; both are asked of the server. */
export function InventoryToolbar({ filters, onFilters }: Props) {
  const [searchText, setSearchText] = useDebouncedField(filters.search, (search) => onFilters({ search }));

  return (
    <>
      <h2 className="page-title mb-4">Inventory</h2>
      <div className="toolbar">
        <div className="min-w-48 flex-1">
          <label htmlFor="stock-search" className="field-label">
            Search
          </label>
          <input
            id="stock-search"
            type="search"
            className="input"
            placeholder="Name, SKU or barcode"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
        </div>
        <Select
          label="Stock level"
          className="w-48"
          value={filters.low_stock ?? ''}
          onChange={(event) =>
            onFilters({ low_stock: event.target.value === 'yes' || event.target.value === 'no' ? event.target.value : undefined })
          }
        >
          <option value="">All products</option>
          <option value="yes">Low or out of stock</option>
          <option value="no">Well stocked</option>
        </Select>
      </div>
    </>
  );
}
