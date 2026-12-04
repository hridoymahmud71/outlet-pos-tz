import { AdjustStockDialog } from '@/features/inventory/components/AdjustStockDialog';
import { InventoryList } from '@/features/inventory/components/InventoryList';
import { InventoryToolbar } from '@/features/inventory/components/InventoryToolbar';
import { ThresholdDialog } from '@/features/inventory/components/ThresholdDialog';
import { usePageTitle } from '@/hooks/usePageTitle';
import { PERM } from '@/lib/permissions';
import { useCan } from '@/store/hooks';
import { useInventoryPage } from './inventory.context';
import { InventoryProvider } from './InventoryProvider';

export function InventoryPage() {
  usePageTitle('Inventory');
  return (
    <InventoryProvider>
      <InventoryPageContent />
    </InventoryProvider>
  );
}

/** Wires the page context to the feature components. */
function InventoryPageContent() {
  const { outletSlug, filters, setFilters, setPage, dialog, openAdjust, openThreshold, closeDialog } =
    useInventoryPage();
  const can = useCan();
  return (
    <div>
      <InventoryToolbar filters={filters} onFilters={setFilters} />
      <InventoryList
        outletSlug={outletSlug}
        filters={filters}
        canManage={can(PERM.INVENTORY_MANAGE)}
        onPage={setPage}
        onAdjust={openAdjust}
        onThreshold={openThreshold}
      />
      <AdjustStockDialog
        outletSlug={outletSlug}
        item={dialog.kind === 'adjust' ? dialog.item : null}
        onClose={closeDialog}
      />
      <ThresholdDialog
        outletSlug={outletSlug}
        item={dialog.kind === 'threshold' ? dialog.item : null}
        onClose={closeDialog}
      />
    </div>
  );
}
