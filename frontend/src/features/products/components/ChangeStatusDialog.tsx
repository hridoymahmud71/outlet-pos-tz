import { toApiError } from '@/lib/errors';
import { toast } from '@/lib/toast';
import type { Product } from '@/types/api';
import { StatusChangeForm } from '@/components/common/StatusChangeForm';
import { Modal } from '@/components/ui/Modal';
import { useChangeProductStatus } from '../hooks';
import { PRODUCT_STATUS_HELP, PRODUCT_STATUS_LABEL, PRODUCT_TRANSITIONS } from '../status';

interface Props {
  /** The product being changed; the dialog is closed when null. */
  product: Product | null;
  onClose: () => void;
}

export function ChangeStatusDialog({ product, onClose }: Props) {
  return (
    <Modal isOpen={!!product} title={product ? `Change status of ${product.name}` : ''} onClose={onClose}>
      {product && <ProductStatusForm product={product} onClose={onClose} />}
    </Modal>
  );
}

function ProductStatusForm({ product, onClose }: { product: Product; onClose: () => void }) {
  const change = useChangeProductStatus(product);
  return (
    <StatusChangeForm
      current={product.status}
      options={PRODUCT_TRANSITIONS[product.status]}
      labelOf={(status) => PRODUCT_STATUS_LABEL[status]}
      helpOf={(status) => PRODUCT_STATUS_HELP[status]}
      finalStatus="DISCONTINUED"
      finalLabel="Discontinue product"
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
