import { Plus } from 'lucide-react';
import { AssignProductDialog } from '@/features/outletCatalog/components/AssignProductDialog';
import { CatalogList } from '@/features/outletCatalog/components/CatalogList';
import { AppointManagerDialog } from '@/features/outlets/components/AppointManagerDialog';
import { ManagersList } from '@/features/outlets/components/ManagersList';
import { OutletFormDialog } from '@/features/outlets/components/OutletFormDialog';
import { OutletHeader } from '@/features/outlets/components/OutletHeader';
import { OutletOverview } from '@/features/outlets/components/OutletOverview';
import { OutletStatusDialog } from '@/features/outlets/components/OutletStatusDialog';
import { useOutlet } from '@/features/outlets/hooks';
import { RemoveManagerDialog } from '@/features/outlets/components/RemoveManagerDialog';
import type { DetailTab } from '@/features/outlets/schemas';
import { Button } from '@/components/ui/Button';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { useOutletDetailPage } from './outletDetail.context';
import { OutletDetailProvider } from './OutletDetailProvider';

const TABS: TabItem[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'managers', label: 'Managers' },
  { id: 'catalog', label: 'Catalog' },
];

export function OutletDetailPage() {
  return (
    <OutletDetailProvider>
      <OutletDetailContent />
    </OutletDetailProvider>
  );
}

/** Wires the page context to the feature components. */
function OutletDetailContent() {
  const {
    outletSlug,
    tab,
    setTab,
    dialog,
    openRename,
    openStatus,
    openAppoint,
    openRemove,
    openAssign,
    openEditAssignment,
    closeDialog,
  } = useOutletDetailPage();
  const outlet = useOutlet(outletSlug);

  return (
    <div>
      <OutletHeader outletSlug={outletSlug} />
      <Tabs items={TABS} value={tab} onChange={(id) => setTab(id as DetailTab)}>
        {tab === 'overview' ? (
          outlet.data && <OutletOverview outlet={outlet.data} onRename={openRename} onChangeStatus={openStatus} />
        ) : tab === 'managers' ? (
          <>
            <div className="mb-3 flex justify-end">
              <Button onClick={openAppoint}>
                <Plus className="size-4" /> Appoint manager
              </Button>
            </div>
            <ManagersList outletSlug={outletSlug} onRemove={openRemove} />
          </>
        ) : (
          <>
            <div className="mb-3 flex justify-end">
              <Button onClick={openAssign}>
                <Plus className="size-4" /> Assign product
              </Button>
            </div>
            <CatalogList outletSlug={outletSlug} onEdit={openEditAssignment} />
          </>
        )}
      </Tabs>

      <OutletFormDialog open={dialog.kind === 'rename'} outlet={outlet.data} onClose={closeDialog} />
      <OutletStatusDialog outlet={dialog.kind === 'status' ? (outlet.data ?? null) : null} onClose={closeDialog} />
      <AppointManagerDialog open={dialog.kind === 'appoint'} outletSlug={outletSlug} onClose={closeDialog} />
      <RemoveManagerDialog
        outletSlug={outletSlug}
        manager={dialog.kind === 'remove' ? dialog.manager : null}
        onClose={closeDialog}
      />
      <AssignProductDialog
        open={dialog.kind === 'assign' || dialog.kind === 'editAssignment'}
        outletSlug={outletSlug}
        assignment={dialog.kind === 'editAssignment' ? dialog.assignment : undefined}
        onClose={closeDialog}
      />
    </div>
  );
}
