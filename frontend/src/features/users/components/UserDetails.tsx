import { formatDateTime } from '@/lib/format';
import type { StaffUser } from '@/types/api';
import { DetailList, Mono } from '@/components/common/DetailList';

/** Every field of one user, read-only. Presentational. */
export function UserDetails({ user }: { user: StaffUser }) {
  return (
    <DetailList
      items={[
        { label: 'Name', value: user.name },
        { label: 'Username', value: <Mono>{user.username}</Mono> },
        { label: 'Email', value: user.email },
        { label: 'Access', value: user.is_active ? 'Active: can sign in' : 'Deactivated: cannot sign in' },
        { label: 'Roles', value: user.roles.map((role) => role.name).join(', ') },
        { label: 'Last sign-in', value: formatDateTime(user.last_login_at) || 'Never' },
        { label: 'Created', value: formatDateTime(user.created_at) },
      ]}
    />
  );
}
