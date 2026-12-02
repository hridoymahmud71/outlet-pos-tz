import { toApiError } from '@/lib/errors';
import { toast } from '@/lib/toast';
import type { Role } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useDeleteRole } from '../hooks';

interface Props {
  /** The role being deleted; the dialog is closed when null. */
  role: Role | null;
  onClose: () => void;
}

export function DeleteRoleDialog({ role, onClose }: Props) {
  return (
    <Modal isOpen={!!role} title={role ? `Delete ${role.name}?` : ''} onClose={onClose}>
      {role && <DeleteForm role={role} onClose={onClose} />}
    </Modal>
  );
}

function DeleteForm({ role, onClose }: { role: Role; onClose: () => void }) {
  const remove = useDeleteRole();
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
