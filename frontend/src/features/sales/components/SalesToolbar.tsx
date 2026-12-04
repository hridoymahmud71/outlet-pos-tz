import { useDebouncedField } from '@/hooks/useDebouncedField';
import { Select } from '@/components/ui/Select';
import { isBackwards, type SaleFilters } from '../schemas';

interface Props {
  filters: SaleFilters;
  onFilters: (patch: Partial<SaleFilters>) => void;
}

/** Receipt search, status, payment and date-range filters; every one of them is asked of the server. */
export function SalesToolbar({ filters, onFilters }: Props) {
  const [searchText, setSearchText] = useDebouncedField(filters.search, (search) => onFilters({ search }));

  return (
    <>
      <h2 className="page-title mb-4">Sales</h2>
      <div className="toolbar">
        <div className="min-w-48 flex-1">
          <label htmlFor="sale-search" className="field-label">
            Receipt
          </label>
          <input
            id="sale-search"
            type="search"
            className="input"
            placeholder="Receipt code or number"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
        </div>
        <Select
          label="Status"
          className="w-40"
          value={filters.status ?? ''}
          onChange={(event) =>
            onFilters({ status: event.target.value === 'COMPLETED' || event.target.value === 'VOIDED' ? event.target.value : undefined })
          }
        >
          <option value="">All sales</option>
          <option value="COMPLETED">Completed</option>
          <option value="VOIDED">Voided</option>
        </Select>
        <Select
          label="Payment"
          className="w-36"
          value={filters.payment_method ?? ''}
          onChange={(event) =>
            onFilters({ payment_method: event.target.value === 'CASH' || event.target.value === 'CARD' ? event.target.value : undefined })
          }
        >
          <option value="">Any</option>
          <option value="CASH">Cash</option>
          <option value="CARD">Card</option>
        </Select>
        <div>
          <label htmlFor="sale-from" className="field-label">
            From
          </label>
          <input
            id="sale-from"
            type="date"
            className="input"
            value={filters.from ?? ''}
            max={filters.to}
            onChange={(event) => onFilters({ from: event.target.value || undefined })}
          />
        </div>
        <div>
          <label htmlFor="sale-to" className="field-label">
            To
          </label>
          <input
            id="sale-to"
            type="date"
            className="input"
            value={filters.to ?? ''}
            min={filters.from}
            onChange={(event) => onFilters({ to: event.target.value || undefined })}
          />
        </div>
      </div>
      {isBackwards(filters) && (
        <p role="alert" className="mb-3 text-sm text-danger">
          The start day is after the end day, so nothing can match.
        </p>
      )}
    </>
  );
}
