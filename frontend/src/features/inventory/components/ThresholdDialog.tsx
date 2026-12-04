import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { applyApiError } from '@/lib/forms';
import type { StockItem } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { TextField } from '@/components/ui/TextField';
import { useAdjustStock } from '../hooks';
import { thresholdFormSchema, type ThresholdFormInput, type ThresholdFormValues } from '../schemas';

interface Props {
  outletSlug: string;
  /** The product whose level is being changed; the dialog is closed when null. */
  item: StockItem | null;
  onClose: () => void;
}

export function ThresholdDialog({ outletSlug, item, onClose }: Props) {
  return (
    <Modal isOpen={!!item} title={item ? `Low-stock level: ${item.name}` : ''} onClose={onClose} size="sm">
      {item && <ThresholdForm outletSlug={outletSlug} item={item} onClose={onClose} />}
    </Modal>
  );
}

function ThresholdForm({ outletSlug, item, onClose }: { outletSlug: string; item: StockItem; onClose: () => void }) {
  const [formError, setFormError] = useState<string | null>(null);
  const adjust = useAdjustStock(outletSlug, { slug: item.product_slug, name: item.name });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ThresholdFormInput, unknown, ThresholdFormValues>({
    resolver: zodResolver(thresholdFormSchema),
    defaultValues: { threshold: String(item.low_stock_threshold) },
  });

  const submit = handleSubmit((values) =>
    adjust.mutate(
      { low_stock_threshold: values.threshold },
      {
        onSuccess: onClose,
        onError: (error) => setFormError(applyApiError(error, setError, [])),
      }
    )
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      {formError && (
        <p role="alert" className="rounded-ui border border-danger p-3 text-sm text-danger">
          {formError}
        </p>
      )}
      <p className="text-sm text-muted">
        The product is shown as low when its stock is at or below this number. It is also what the low-stock alert uses.
      </p>
      <TextField
        label="Low-stock level"
        data-autofocus=""
        inputMode="numeric"
        autoComplete="off"
        error={errors.threshold?.message}
        {...register('threshold')}
      />
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={adjust.isPending}>
          Save level
        </Button>
      </div>
    </form>
  );
}
