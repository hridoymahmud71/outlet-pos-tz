import { useState } from 'react';
import { toApiError } from '@/lib/errors';
import { toast } from '@/lib/toast';
import type { Product, ProductStatus } from '@/types/api';
import { Button } from '@/components/ui/Button';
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
      {product && <StatusForm product={product} onClose={onClose} />}
    </Modal>
  );
}

function StatusForm({ product, onClose }: { product: Product; onClose: () => void }) {
  const [next, setNext] = useState<ProductStatus | null>(null);
  const change = useChangeProductStatus(product);

  const confirm = () => {
    if (!next) return;
    change.mutate(next, {
      onSuccess: onClose,
      onError: (error) => toast.error(toApiError(error).message),
    });
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        Now: <strong>{PRODUCT_STATUS_LABEL[product.status]}</strong>. Choose what it becomes.
      </p>
      <fieldset className="space-y-2">
        <legend className="sr-only">New status</legend>
        {PRODUCT_TRANSITIONS[product.status].map((status) => (
          <label key={status} className="card flex cursor-pointer items-start gap-3 p-3">
            <input
              type="radio"
              name="status"
              value={status}
              checked={next === status}
              onChange={() => setNext(status)}
              className="mt-1"
            />
            <span>
              <span className="block font-medium">{PRODUCT_STATUS_LABEL[status]}</span>
              <span className="block text-sm text-muted">{PRODUCT_STATUS_HELP[status]}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant={next === 'DISCONTINUED' ? 'destructive' : 'default'}
          disabled={!next}
          loading={change.isPending}
          onClick={confirm}
        >
          {next === 'DISCONTINUED' ? 'Discontinue product' : 'Change status'}
        </Button>
      </div>
    </div>
  );
}
