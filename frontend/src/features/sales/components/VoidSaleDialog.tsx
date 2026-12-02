import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { applyApiError } from '@/lib/forms';
import type { Sale } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { TextArea } from '@/components/ui/TextArea';
import { useVoidSale } from '../hooks';
import { voidFormSchema, type VoidFormValues } from '../schemas';

interface Props {
  open: boolean;
  outletSlug: string;
  sale: Sale;
  onClose: () => void;
}

export function VoidSaleDialog({ open, outletSlug, sale, onClose }: Props) {
  return (
    <Modal isOpen={open} title={`Void sale ${sale.receipt_code}?`} onClose={onClose}>
      {/* Mounted only while open, so the form starts fresh every time. */}
      <VoidForm outletSlug={outletSlug} sale={sale} onClose={onClose} />
    </Modal>
  );
}

function VoidForm({ outletSlug, sale, onClose }: Omit<Props, 'open'>) {
  const [formError, setFormError] = useState<string | null>(null);
  const voidSale = useVoidSale(outletSlug, sale.receipt_no);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<VoidFormValues>({ resolver: zodResolver(voidFormSchema), defaultValues: { reason: '' } });

  const submit = handleSubmit((values) =>
    voidSale.mutate(values.reason, {
      onSuccess: onClose,
      onError: (error) => setFormError(applyApiError(error, setError, ['reason'])),
    })
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <p className="text-sm text-muted">
        The goods go back into stock and the sale stops counting in the reports. The receipt number stays used, and
        this cannot be undone.
      </p>
      {formError && (
        <p role="alert" className="rounded-ui border border-danger p-3 text-sm text-danger">
          {formError}
        </p>
      )}
      <TextArea label="Reason" error={errors.reason?.message} {...register('reason')} />
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="destructive" loading={voidSale.isPending}>
          Void sale
        </Button>
      </div>
    </form>
  );
}
