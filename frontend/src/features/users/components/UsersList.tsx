import { EmptyState, ErrorState, LoadingState } from '@/components/common/PageStates';
import { Pagination } from '@/components/common/Pagination';
import type { StaffUser } from '@/types/api';
import { useUserList } from '../hooks';
import type { UserFilters } from '../schemas';
import { UsersTable } from './UsersTable';

const PAGE_SIZE = 20;

interface Props {
  filters: UserFilters;
  onPage: (page: number) => void;
  onEdit: (user: StaffUser) => void;
  onRoles: (user: StaffUser) => void;
}

/** Fetches the list and decides what to show: loading, error, empty or the table. */
export function UsersList({ filters, onPage, onEdit, onRoles }: Props) {
  const users = useUserList({ ...filters, limit: PAGE_SIZE });

  if (users.isPending) return <LoadingState label="Loading users" />;
  if (users.isError) return <ErrorState error={users.error} onRetry={() => void users.refetch()} />;
  if (users.data.items.length === 0) {
    return <EmptyState title="No users found">Try other filters, or create a user.</EmptyState>;
  }
  return (
    <>
      <UsersTable users={users.data.items} onEdit={onEdit} onRoles={onRoles} />
      <Pagination meta={users.data.meta} onPage={onPage} />
    </>
  );
}
