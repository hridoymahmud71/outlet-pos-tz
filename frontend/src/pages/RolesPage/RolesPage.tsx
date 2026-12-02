import { Plus } from 'lucide-react';
import { DeleteRoleDialog } from '@/features/roles/components/DeleteRoleDialog';
import { RoleFormDialog } from '@/features/roles/components/RoleFormDialog';
import { RolesList } from '@/features/roles/components/RolesList';
import { usePageTitle } from '@/hooks/usePageTitle';
import { Button } from '@/components/ui/Button';
import { useRolesPage } from './roles.context';
import { RolesProvider } from './RolesProvider';

export function RolesPage() {
  usePageTitle('Roles');
  return (
    <RolesProvider>
      <RolesPageContent />
    </RolesProvider>
  );
}

/** Wires the page context to the feature components. */
function RolesPageContent() {
  const { dialog, openCreate, openRole, openDelete, closeDialog } = useRolesPage();
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="page-title">Roles</h2>
        <Button onClick={openCreate}>
          <Plus className="size-4" /> New role
        </Button>
      </div>
      <RolesList onOpen={openRole} onDelete={openDelete} />
      <RoleFormDialog
        open={dialog.kind === 'create' || dialog.kind === 'open'}
        role={dialog.kind === 'open' ? dialog.role : undefined}
        onClose={closeDialog}
      />
      <DeleteRoleDialog role={dialog.kind === 'delete' ? dialog.role : null} onClose={closeDialog} />
    </div>
  );
}
