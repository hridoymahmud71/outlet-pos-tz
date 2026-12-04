import { UserFormDialog } from '@/features/users/components/UserFormDialog';
import { UserRolesDialog } from '@/features/users/components/UserRolesDialog';
import { UsersList } from '@/features/users/components/UsersList';
import { UsersToolbar } from '@/features/users/components/UsersToolbar';
import { rolesLockedReason } from '@/features/users/rules';
import { usePageTitle } from '@/hooks/usePageTitle';
import { HQ_SCOPE } from '@/lib/scope';
import { useAppSelector } from '@/store/hooks';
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
  const me = useAppSelector((state) => state.auth.user?.username);
  return (
    <div>
      <UsersToolbar filters={filters} onFilters={setFilters} onCreate={openCreate} />
      <UsersList
        scope={HQ_SCOPE}
        filters={filters}
        onPage={setPage}
        onEdit={openEdit}
        onRoles={openRoles}
        detailLinks
        rolesLockedReason={(user) => rolesLockedReason(user, HQ_SCOPE, me)}
      />
      <UserFormDialog
        scope={HQ_SCOPE}
        open={dialog.kind === 'create' || dialog.kind === 'edit'}
        user={dialog.kind === 'edit' ? dialog.user : undefined}
        onClose={closeDialog}
      />
      <UserRolesDialog scope={HQ_SCOPE} user={dialog.kind === 'roles' ? dialog.user : null} onClose={closeDialog} />
    </div>
  );
}
