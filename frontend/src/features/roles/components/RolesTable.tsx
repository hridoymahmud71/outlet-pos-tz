import type { Role } from '@/types/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface Props {
  roles: Role[];
  onOpen: (role: Role) => void;
  onDelete: (role: Role) => void;
}

/** Presentational: renders rows and reports clicks. No queries, no page state. */
export function RolesTable({ roles, onOpen, onDelete }: Props) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Role</th>
            <th className="text-right">Permissions</th>
            <th className="text-right">Users</th>
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {roles.map((role) => (
            <tr key={role.slug}>
              <td>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{role.name}</span>
                  {role.is_system && <Badge className="bg-surface-2 text-muted">System</Badge>}
                </div>
                <div className="text-xs text-muted">{role.slug}</div>
              </td>
              <td className="text-right tabular-nums">{role.permissions.length}</td>
              <td className="text-right tabular-nums">{role.user_count}</td>
              <td>
                <div className="flex justify-end gap-1">
                  <Button variant="ghost" onClick={() => onOpen(role)}>
                    {role.is_system ? 'View' : 'Edit'}
                  </Button>
                  {!role.is_system && (
                    <Button variant="ghost" onClick={() => onDelete(role)}>
                      Delete
                    </Button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
