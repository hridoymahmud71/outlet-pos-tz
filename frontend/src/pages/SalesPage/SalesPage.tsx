import { SalesList } from '@/features/sales/components/SalesList';
import { SalesToolbar } from '@/features/sales/components/SalesToolbar';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useSalesPage } from './sales.context';
import { SalesProvider } from './SalesProvider';

export function SalesPage() {
  usePageTitle('Sales');
  return (
    <SalesProvider>
      <SalesPageContent />
    </SalesProvider>
  );
}

/** Wires the page context to the feature components. */
function SalesPageContent() {
  const { outletSlug, filters, setFilters, setPage } = useSalesPage();
  return (
    <div>
      <SalesToolbar filters={filters} onFilters={setFilters} />
      <SalesList outletSlug={outletSlug} filters={filters} onPage={setPage} />
    </div>
  );
}
