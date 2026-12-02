import { toApiError } from '@/lib/errors';
import { toast } from '@/lib/toast';
import type { StaffUser } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useRemoveManager } from '../hooks';

interface Props {
  outletSlug: string;
  /** The manager being removed; the dialog is closed when null. */
  manager: StaffUser | null;
  onClose: () => void;
}

export function RemoveManagerDialog({ outletSlug, manager, onClose }: Props) {
  return (
    <Modal isOpen={!!manager} title={manager ? `Remove ${manager.name}?` : ''} onClose={onClose}>
      {manager && <RemoveForm outletSlug={outletSlug} manager={manager} onClose={onClose} />}
    </Modal>
  );
}

function RemoveForm({ outletSlug, manager, onClose }: Props & { manager: StaffUser }) {
  const remove = useRemoveManager(outletSlug);
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        <strong>{manager.username}</strong> stops being a manager here. The account stays and keeps any other roles.
        An outlet must keep at least one manager.
      </p>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          loading={remove.isPending}
          onClick={() =>
            remove.mutate(manager.username, {
              onSuccess: onClose,
              onError: (error) => toast.error(toApiError(error).message),
            })
          }
        >
          Remove manager
        </Button>
      </div>
    </div>
  );
}
