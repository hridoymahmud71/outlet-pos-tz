import { UserFormDialog } from '@/features/users/components/UserFormDialog';
import { UserRolesDialog } from '@/features/users/components/UserRolesDialog';
import { UsersList } from '@/features/users/components/UsersList';
import { UsersToolbar } from '@/features/users/components/UsersToolbar';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useUsersPage } from './users.context';
import { UsersProvider } from './UsersProvider';

export function UsersPage() {
  usePageTitle('Users');
  return (
    <UsersProvider>
      <UsersPageContent />
    </UsersProvider>
  );
}

/** Wires the page context to the feature components. */
function UsersPageContent() {
  const { filters, setFilters, setPage, dialog, openCreate, openEdit, openRoles, closeDialog } = useUsersPage();
  return (
    <div>
      <UsersToolbar filters={filters} onFilters={setFilters} onCreate={openCreate} />
      <UsersList filters={filters} onPage={setPage} onEdit={openEdit} onRoles={openRoles} />
      <UserFormDialog
        open={dialog.kind === 'create' || dialog.kind === 'edit'}
        user={dialog.kind === 'edit' ? dialog.user : undefined}
        onClose={closeDialog}
      />
      <UserRolesDialog user={dialog.kind === 'roles' ? dialog.user : null} onClose={closeDialog} />
    </div>
  );
}
