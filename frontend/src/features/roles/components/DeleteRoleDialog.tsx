import { toApiError } from '@/lib/errors';
import type { Scope } from '@/lib/scope';
import { toast } from '@/lib/toast';
import type { Role } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useDeleteRole } from '../hooks';

interface Props {
  scope: Scope;
  /** The role being deleted; the dialog is closed when null. */
  role: Role | null;
  onClose: () => void;
}

export function DeleteRoleDialog({ scope, role, onClose }: Props) {
  return (
    <Modal isOpen={!!role} title={role ? `Delete ${role.name}?` : ''} onClose={onClose}>
      {role && <DeleteForm scope={scope} role={role} onClose={onClose} />}
    </Modal>
  );
}

function DeleteForm({ scope, role, onClose }: { scope: Scope; role: Role; onClose: () => void }) {
  const remove = useDeleteRole(scope);
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        The role <strong>{role.name}</strong> is removed for good. A role that is still given to users cannot be
        deleted: take it away from them first.
      </p>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          loading={remove.isPending}
          onClick={() =>
            remove.mutate(role.slug, {
              onSuccess: onClose,
              onError: (error) => toast.error(toApiError(error).message),
            })
          }
        >
          Delete role
        </Button>
      </div>
    </div>
  );
}
