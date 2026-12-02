import { useState } from 'react';
import { Search } from 'lucide-react';
import { useDebouncedField } from '@/hooks/useDebouncedField';
import type { PosFilters } from '../schemas';

interface Props {
  filters: PosFilters;
  onFilters: (patch: Partial<PosFilters>) => void;
  /** Enter was pressed with this text: a barcode scanner types the code and then Enter. */
  /** Resolves true when the code matched a product (the box is then cleared). */
  onScan: (text: string) => Promise<boolean>;
}

/** The search box. A scanner types into it too, so Enter looks the code up straight away. */
export function PosToolbar({ filters, onFilters, onScan }: Props) {
  const [searchText, setSearchText] = useDebouncedField(filters.search, (search) => onFilters({ search }));
  const [scanning, setScanning] = useState(false);

  return (
    <div className="relative">
      <label htmlFor="pos-search" className="sr-only">
        Search products
      </label>
      <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <input
        id="pos-search"
        type="search"
        autoFocus
        autoComplete="off"
        className="input pl-9"
        placeholder="Search by name or SKU, or scan a barcode"
        value={searchText}
        readOnly={scanning}
        onChange={(event) => setSearchText(event.target.value)}
        onKeyDown={async (event) => {
          if (event.key !== 'Enter' || !searchText.trim()) return;
          event.preventDefault();
          setScanning(true);
          try {
            if (await onScan(searchText.trim())) setSearchText('');
          } finally {
            setScanning(false);
          }
        }}
      />
    </div>
  );
}
