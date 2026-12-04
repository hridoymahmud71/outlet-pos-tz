import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { UserDetails } from '@/features/users/components/UserDetails';
import { UserFormDialog } from '@/features/users/components/UserFormDialog';
import { UserHeader } from '@/features/users/components/UserHeader';
import { UserRolesDialog } from '@/features/users/components/UserRolesDialog';
import { useUser } from '@/features/users/hooks';
import { usePageTitle } from '@/hooks/usePageTitle';
import { HQ_SCOPE } from '@/lib/scope';
import { ErrorState, LoadingState } from '@/components/common/PageStates';
import { useUserDetailPage } from './userDetail.context';
import { UserDetailProvider } from './UserDetailProvider';

export function UserDetailPage() {
  return (
    <UserDetailProvider>
      <UserDetailContent />
    </UserDetailProvider>
  );
}

/** Loads the user and decides what to show; wires the page context to the feature components. */
function UserDetailContent() {
  const { username, dialog, openEdit, openRoles, closeDialog } = useUserDetailPage();
  const user = useUser(HQ_SCOPE, username);
  usePageTitle(user.data?.name ?? 'User');

  if (user.isPending) return <LoadingState label="Loading user" />;
  if (user.isError) {
    return (
      <div>
        <Link to="/hq/users" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
          <ArrowLeft className="size-4" /> All users
        </Link>
        <ErrorState error={user.error} onRetry={() => void user.refetch()} />
      </div>
    );
  }
  return (
    <div>
      <UserHeader user={user.data} onEdit={openEdit} onRoles={openRoles} />
      <UserDetails user={user.data} />
      <UserFormDialog scope={HQ_SCOPE} open={dialog.kind === 'edit'} user={user.data} onClose={closeDialog} />
      <UserRolesDialog scope={HQ_SCOPE} user={dialog.kind === 'roles' ? user.data : null} onClose={closeDialog} />
    </div>
  );
}
