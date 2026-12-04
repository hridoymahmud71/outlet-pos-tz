import { Plus } from 'lucide-react';
import { DeleteRoleDialog } from '@/features/roles/components/DeleteRoleDialog';
import { RoleFormDialog } from '@/features/roles/components/RoleFormDialog';
import { RolesList } from '@/features/roles/components/RolesList';
import { usePageTitle } from '@/hooks/usePageTitle';
import { Button } from '@/components/ui/Button';
import { useOutletRolesPage } from './outletRoles.context';
import { OutletRolesProvider } from './OutletRolesProvider';

export function OutletRolesPage() {
  usePageTitle('Roles');
  return (
    <OutletRolesProvider>
      <OutletRolesContent />
    </OutletRolesProvider>
  );
}

/** Wires the page context to the same feature components head office's Roles page uses. */
function OutletRolesContent() {
  const { scope, dialog, openCreate, openRole, openDelete, closeDialog } = useOutletRolesPage();
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="page-title">Roles</h2>
        <Button onClick={openCreate}>
          <Plus className="size-4" /> New role
        </Button>
      </div>
      <p className="mb-3 text-sm text-muted">
        Roles decide what your staff can do at this outlet. You can only give permissions you hold yourself.
      </p>
      <RolesList scope={scope} onOpen={openRole} onDelete={openDelete} />
      <RoleFormDialog
        scope={scope}
        open={dialog.kind === 'create' || dialog.kind === 'open'}
        role={dialog.kind === 'open' ? dialog.role : undefined}
        onClose={closeDialog}
      />
      <DeleteRoleDialog scope={scope} role={dialog.kind === 'delete' ? dialog.role : null} onClose={closeDialog} />
    </div>
  );
}
