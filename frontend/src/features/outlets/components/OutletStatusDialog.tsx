import { toApiError } from '@/lib/errors';
import { toast } from '@/lib/toast';
import type { Outlet } from '@/types/api';
import { StatusChangeForm } from '@/components/common/StatusChangeForm';
import { Modal } from '@/components/ui/Modal';
import { useChangeOutletStatus } from '../hooks';
import { OUTLET_STATUS_HELP, OUTLET_STATUS_LABEL, OUTLET_TRANSITIONS } from '../status';

interface Props {
  /** The outlet being changed; the dialog is closed when null. */
  outlet: Outlet | null;
  onClose: () => void;
}

export function OutletStatusDialog({ outlet, onClose }: Props) {
  return (
    <Modal isOpen={!!outlet} title={outlet ? `Change status of ${outlet.name}` : ''} onClose={onClose}>
      {outlet && <OutletStatusForm outlet={outlet} onClose={onClose} />}
    </Modal>
  );
}

function OutletStatusForm({ outlet, onClose }: { outlet: Outlet; onClose: () => void }) {
  const change = useChangeOutletStatus(outlet);
  return (
    <StatusChangeForm
      current={outlet.status}
      options={OUTLET_TRANSITIONS[outlet.status]}
      labelOf={(status) => OUTLET_STATUS_LABEL[status]}
      helpOf={(status) => OUTLET_STATUS_HELP[status]}
      finalStatus="CLOSED"
      finalLabel="Close outlet"
      pending={change.isPending}
      onCancel={onClose}
      onConfirm={(status) =>
        change.mutate(status, {
          onSuccess: onClose,
          onError: (error) => toast.error(toApiError(error).message),
        })
      }
    />
  );
}
