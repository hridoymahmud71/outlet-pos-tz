import { UserFormDialog } from '@/features/users/components/UserFormDialog';
import { UserRolesDialog } from '@/features/users/components/UserRolesDialog';
import { UsersList } from '@/features/users/components/UsersList';
import { UsersToolbar } from '@/features/users/components/UsersToolbar';
import { rolesLockedReason } from '@/features/users/rules';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useAppSelector } from '@/store/hooks';
import { useStaffPage } from './staff.context';
import { StaffProvider } from './StaffProvider';

export function StaffPage() {
  usePageTitle('Staff');
  return (
    <StaffProvider>
      <StaffPageContent />
    </StaffProvider>
  );
}

/** Wires the page context to the same feature components head office's Users page uses. */
function StaffPageContent() {
  const { scope, filters, setFilters, setPage, dialog, openCreate, openEdit, openRoles, closeDialog } = useStaffPage();
  const me = useAppSelector((state) => state.auth.user?.username);
  return (
    <div>
      <UsersToolbar
        title="Staff"
        newLabel="New staff member"
        filters={filters}
        onFilters={setFilters}
        onCreate={openCreate}
      />
      <UsersList
        scope={scope}
        filters={filters}
        onPage={setPage}
        onEdit={openEdit}
        onRoles={openRoles}
        rolesLockedReason={(user) => rolesLockedReason(user, scope, me)}
      />
      <UserFormDialog
        scope={scope}
        open={dialog.kind === 'create' || dialog.kind === 'edit'}
        user={dialog.kind === 'edit' ? dialog.user : undefined}
        onClose={closeDialog}
      />
      <UserRolesDialog scope={scope} user={dialog.kind === 'roles' ? dialog.user : null} onClose={closeDialog} />
    </div>
  );
}
