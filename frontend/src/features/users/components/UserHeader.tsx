import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import type { StaffUser } from '@/types/api';
import { EntityImage } from '@/components/common/EntityImage';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/Button';

interface Props {
  user: StaffUser;
  onEdit: () => void;
  onRoles: () => void;
}

/** Name, access and the actions for one user, with a way back to the list. Presentational. */
export function UserHeader({ user, onEdit, onRoles }: Props) {
  return (
    <div className="mb-4">
      <Link to="/hq/users" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="size-4" /> All users
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <EntityImage kind="user" className="size-14" />
        <h2 className="page-title">{user.name}</h2>
        <StatusBadge status={user.is_active ? 'ACTIVE' : 'INACTIVE'} />
        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={onEdit}>
            Edit
          </Button>
          <Button variant="outline" onClick={onRoles}>
            Change roles
          </Button>
        </div>
      </div>
    </div>
  );
}
