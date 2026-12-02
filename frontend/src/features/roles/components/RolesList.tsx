import { EmptyState, ErrorState, LoadingState } from '@/components/common/PageStates';
import type { Role } from '@/types/api';
import { useHqRoles } from '../hooks';
import { RolesTable } from './RolesTable';

interface Props {
  onOpen: (role: Role) => void;
  onDelete: (role: Role) => void;
}

/** Fetches the roles and decides what to show: loading, error, empty or the table. */
export function RolesList({ onOpen, onDelete }: Props) {
  const roles = useHqRoles();

  if (roles.isPending) return <LoadingState label="Loading roles" />;
  if (roles.isError) return <ErrorState error={roles.error} onRetry={() => void roles.refetch()} />;
  if (roles.data.length === 0) return <EmptyState title="No roles yet">Create the first role.</EmptyState>;
  return <RolesTable roles={roles.data} onOpen={onOpen} onDelete={onDelete} />;
}
