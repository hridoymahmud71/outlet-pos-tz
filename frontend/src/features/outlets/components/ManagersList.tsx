import type { StaffUser } from '@/types/api';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/PageStates';
import { Button } from '@/components/ui/Button';
import { useManagers } from '../hooks';

interface Props {
  outletSlug: string;
  onRemove: (manager: StaffUser) => void;
}

/** The outlet's managers. Every outlet must keep at least one, which the server enforces. */
export function ManagersList({ outletSlug, onRemove }: Props) {
  const managers = useManagers(outletSlug);

  if (managers.isPending) return <LoadingState label="Loading managers" />;
  if (managers.isError) return <ErrorState error={managers.error} onRetry={() => void managers.refetch()} />;
  if (managers.data.length === 0) {
    return <EmptyState title="No managers yet">Appoint a manager so this outlet can run its own staff.</EmptyState>;
  }
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Manager</th>
            <th className="hidden md:table-cell">Email</th>
            <th>Account</th>
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {managers.data.map((manager) => (
            <tr key={manager.username}>
              <td>
                <div className="font-medium">{manager.name}</div>
                <div className="text-xs text-muted">{manager.username}</div>
              </td>
              <td className="hidden md:table-cell">{manager.email}</td>
              <td>{manager.is_active ? 'Active' : 'Deactivated'}</td>
              <td>
                <div className="flex justify-end">
                  <Button variant="ghost" onClick={() => onRemove(manager)}>
                    Remove
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
