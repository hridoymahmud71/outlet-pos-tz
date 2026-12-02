import { ChangeStatusDialog } from '@/features/products/components/ChangeStatusDialog';
import { ProductFormDialog } from '@/features/products/components/ProductFormDialog';
import { ProductsList } from '@/features/products/components/ProductsList';
import { ProductsToolbar } from '@/features/products/components/ProductsToolbar';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useProductsPage } from './products.context';
import { ProductsProvider } from './ProductsProvider';

export function ProductsPage() {
  usePageTitle('Products');
  return (
    <ProductsProvider>
      <ProductsPageContent />
    </ProductsProvider>
  );
}

/** Wires the page context to the feature components. */
function ProductsPageContent() {
  const { filters, setFilters, setPage, dialog, openCreate, openEdit, openStatus, closeDialog } = useProductsPage();
  return (
    <div>
      <ProductsToolbar filters={filters} onFilters={setFilters} onCreate={openCreate} />
      <ProductsList filters={filters} onPage={setPage} onEdit={openEdit} onChangeStatus={openStatus} />
      <ProductFormDialog
        open={dialog.kind === 'create' || dialog.kind === 'edit'}
        product={dialog.kind === 'edit' ? dialog.product : undefined}
        onClose={closeDialog}
      />
      <ChangeStatusDialog product={dialog.kind === 'status' ? dialog.product : null} onClose={closeDialog} />
    </div>
  );
}
