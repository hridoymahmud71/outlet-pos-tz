import { Plus } from 'lucide-react';
import { useDebouncedField } from '@/hooks/useDebouncedField';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { OUTLET_FILTER_STATUSES, type OutletFilters } from '../schemas';
import { OUTLET_STATUS_LABEL } from '../status';

interface Props {
  filters: OutletFilters;
  onFilters: (patch: Partial<OutletFilters>) => void;
  onCreate: () => void;
}

/** Search and status filter plus the "new outlet" action. */
export function OutletsToolbar({ filters, onFilters, onCreate }: Props) {
  const [searchText, setSearchText] = useDebouncedField(filters.search, (search) => onFilters({ search }));

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="page-title">Outlets</h2>
        <Button onClick={onCreate}>
          <Plus className="size-4" /> New outlet
        </Button>
      </div>

      <div className="toolbar">
        <div className="min-w-48 flex-1">
          <label htmlFor="outlet-search" className="field-label">
            Search
          </label>
          <input
            id="outlet-search"
            type="search"
            className="input"
            placeholder="Name or code"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
        </div>
        <Select
          label="Status"
          className="w-52"
          value={filters.status ?? ''}
          onChange={(event) =>
            onFilters({ status: OUTLET_FILTER_STATUSES.find((status) => status === event.target.value) })
          }
        >
          <option value="">Not closed</option>
          <option value="all">All</option>
          {OUTLET_FILTER_STATUSES.filter((status) => status !== 'all').map((status) => (
            <option key={status} value={status}>
              {OUTLET_STATUS_LABEL[status]}
            </option>
          ))}
        </Select>
      </div>
    </>
  );
}
