import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { changeProductStatus } from '@/api/products';
import { toApiError } from '@/lib/errors';
import { PRODUCT_STATUS_HELP, PRODUCT_STATUS_LABEL, PRODUCT_TRANSITIONS } from '@/lib/status';
import { toast } from '@/lib/toast';
import type { Product, ProductStatus } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

interface Props {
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
  const queryClient = useQueryClient();
  const options = PRODUCT_TRANSITIONS[product.status];
  const [next, setNext] = useState<ProductStatus | null>(null);
  const change = useMutation({
    mutationFn: (status: ProductStatus) => changeProductStatus(product.slug, status),
    onSuccess: (_, status) => {
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success(`${product.name} is now ${PRODUCT_STATUS_LABEL[status].toLowerCase()}`);
      onClose();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        Now: <strong>{PRODUCT_STATUS_LABEL[product.status]}</strong>. Choose what it becomes.
      </p>
      <fieldset className="space-y-2">
        <legend className="sr-only">New status</legend>
        {options.map((status) => (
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
          onClick={() => next && change.mutate(next)}
        >
          {next === 'DISCONTINUED' ? 'Discontinue product' : 'Change status'}
        </Button>
      </div>
    </div>
  );
}
