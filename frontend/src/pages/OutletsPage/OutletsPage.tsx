import { OutletFormDialog } from '@/features/outlets/components/OutletFormDialog';
import { OutletsList } from '@/features/outlets/components/OutletsList';
import { OutletStatusDialog } from '@/features/outlets/components/OutletStatusDialog';
import { OutletsToolbar } from '@/features/outlets/components/OutletsToolbar';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useOutletsPage } from './outlets.context';
import { OutletsProvider } from './OutletsProvider';

export function OutletsPage() {
  usePageTitle('Outlets');
  return (
    <OutletsProvider>
      <OutletsPageContent />
    </OutletsProvider>
  );
}

/** Wires the page context to the feature components. */
function OutletsPageContent() {
  const { filters, setFilters, setPage, dialog, openCreate, openRename, openStatus, closeDialog } = useOutletsPage();
  return (
    <div>
      <OutletsToolbar filters={filters} onFilters={setFilters} onCreate={openCreate} />
      <OutletsList filters={filters} onPage={setPage} onRename={openRename} onChangeStatus={openStatus} />
      <OutletFormDialog
        open={dialog.kind === 'create' || dialog.kind === 'rename'}
        outlet={dialog.kind === 'rename' ? dialog.outlet : undefined}
        onClose={closeDialog}
      />
      <OutletStatusDialog outlet={dialog.kind === 'status' ? dialog.outlet : null} onClose={closeDialog} />
    </div>
  );
}
