import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { applyApiError } from '@/lib/forms';
import type { StockItem } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { TextField } from '@/components/ui/TextField';
import { useAdjustStock } from '../hooks';
import { adjustFormSchema, toChange, type AdjustFormInput, type AdjustFormValues } from '../schemas';

interface Props {
  outletSlug: string;
  /** The product whose stock is being changed; the dialog is closed when null. */
  item: StockItem | null;
  onClose: () => void;
}

export function AdjustStockDialog({ outletSlug, item, onClose }: Props) {
  return (
    <Modal isOpen={!!item} title={item ? `Adjust stock: ${item.name}` : ''} onClose={onClose} size="sm">
      {/* Mounted only while open, so the form starts fresh every time. */}
      {item && <AdjustForm outletSlug={outletSlug} item={item} onClose={onClose} />}
    </Modal>
  );
}

function AdjustForm({ outletSlug, item, onClose }: { outletSlug: string; item: StockItem; onClose: () => void }) {
  const [formError, setFormError] = useState<string | null>(null);
  const adjust = useAdjustStock(outletSlug, { slug: item.product_slug, name: item.name });
  // A discontinued product only sells off what is left, so it can be written down but never restocked.
  const canAdd = item.product_status !== 'DISCONTINUED';
  const schema = useMemo(() => adjustFormSchema(item.quantity), [item.quantity]);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<AdjustFormInput, unknown, AdjustFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { mode: canAdd ? 'add' : 'remove', quantity: '' },
  });

  const mode = useWatch({ control, name: 'mode' });
  const quantity = useWatch({ control, name: 'quantity' });
  const typed = /^\d+$/.test(String(quantity).trim()) ? Number(quantity) : null;
  const after = typed === null ? null : item.quantity + (mode === 'add' ? typed : -typed);

  const submit = handleSubmit((values) =>
    adjust.mutate(
      { change: toChange(values) },
      {
        onSuccess: onClose,
        // The server's field is `change`, which is no field of this form, so its message goes above the form.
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
        In stock now: <strong className="text-foreground">{item.quantity}</strong>
      </p>
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">What happened</legend>
        <label className="flex h-control cursor-pointer items-center justify-center rounded-ui border border-border text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
          <input type="radio" value="add" className="sr-only" disabled={!canAdd} {...register('mode')} />
          Stock received
        </label>
        <label className="flex h-control cursor-pointer items-center justify-center rounded-ui border border-border text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/10">
          <input type="radio" value="remove" className="sr-only" {...register('mode')} />
          Remove stock
        </label>
      </fieldset>
      {!canAdd && (
        <p className="text-xs text-muted">This product is discontinued, so it cannot be restocked. It can still be written down.</p>
      )}
      <TextField
        label="Quantity"
        data-autofocus=""
        inputMode="numeric"
        autoComplete="off"
        error={errors.quantity?.message}
        {...register('quantity')}
      />
      {after !== null && (
        <p className="text-sm text-muted" aria-live="polite">
          Stock after this: <strong className={after < 0 ? 'text-danger' : 'text-foreground'}>{after}</strong>
        </p>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={adjust.isPending}>
          Update stock
        </Button>
      </div>
    </form>
  );
}
