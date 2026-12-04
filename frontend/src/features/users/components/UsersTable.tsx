import { Link } from '@tanstack/react-router';
import { formatDateTime } from '@/lib/format';
import type { StaffUser } from '@/types/api';
import { EntityImage } from '@/components/common/EntityImage';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/Button';

interface Props {
  users: StaffUser[];
  onEdit: (user: StaffUser) => void;
  onRoles: (user: StaffUser) => void;
  detailLinks?: boolean;
  rolesLockedReason?: (user: StaffUser) => string | null;
}

/** Presentational: renders rows and reports clicks. No queries, no page state. */
export function UsersTable({ users, onEdit, onRoles, detailLinks = true, rolesLockedReason }: Props) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>User</th>
            <th className="hidden md:table-cell">Roles</th>
            <th className="hidden lg:table-cell">Last sign-in</th>
            <th>Access</th>
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.username}>
              <td>
                <div className="flex items-center gap-3">
                  <EntityImage kind="user" />
                  <div className="min-w-0">
                    {detailLinks ? (
                      <Link
                        to="/hq/users/$username"
                        params={{ username: user.username }}
                        className="font-medium text-primary hover:underline"
                      >
                        {user.name}
                      </Link>
                    ) : (
                      <span className="font-medium">{user.name}</span>
                    )}
                    <div className="text-xs text-muted">
                      {user.username} · {user.email}
                    </div>
                  </div>
                </div>
              </td>
              <td className="hidden md:table-cell">
                {user.roles.length ? user.roles.map((role) => role.name).join(', ') : <span className="text-muted">None</span>}
              </td>
              <td className="hidden lg:table-cell">
                {formatDateTime(user.last_login_at) || <span className="text-muted">Never</span>}
              </td>
              <td>
                <StatusBadge status={user.is_active ? 'ACTIVE' : 'INACTIVE'} />
              </td>
              <td>
                <div className="flex justify-end gap-1">
                  <Button variant="ghost" onClick={() => onEdit(user)}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={!!rolesLockedReason?.(user)}
                    title={rolesLockedReason?.(user) ?? undefined}
                    onClick={() => onRoles(user)}
                  >
                    Roles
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
