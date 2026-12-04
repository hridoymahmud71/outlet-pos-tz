import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { formatMoney } from '@/lib/format';
import { applyApiError } from '@/lib/forms';
import { isZeroPrice } from '@/lib/price';
import { toast } from '@/lib/toast';
import type { Product } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { TextArea } from '@/components/ui/TextArea';
import { TextField } from '@/components/ui/TextField';
import { useCreateProduct, useUpdateProduct } from '../hooks';
import {
  createProductFormSchema,
  editProductFormSchema,
  toProductPayload,
  type ProductFormValues,
} from '../schemas';

const FIELDS = ['name', 'sku', 'barcode', 'category', 'description', 'base_price'] as const;

interface Props {
  open: boolean;
  /** The product to edit, or undefined to create a new one. */
  product?: Product;
  onClose: () => void;
}

export function ProductFormDialog({ open, product, onClose }: Props) {
  return (
    <Modal isOpen={open} title={product ? `Edit ${product.name}` : 'New product'} onClose={onClose}>
      {/* Mounted only while open, so the form starts fresh every time. */}
      <ProductForm product={product} onClose={onClose} />
    </Modal>
  );
}

function ProductForm({ product, onClose }: Pick<Props, 'product' | 'onClose'>) {
  const [formError, setFormError] = useState<string | null>(null);
  const create = useCreateProduct();
  const update = useUpdateProduct(product?.slug ?? '');
  const saving = create.isPending || update.isPending;

  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(product ? editProductFormSchema : createProductFormSchema),
    defaultValues: {
      name: product?.name ?? '',
      sku: product?.sku ?? '',
      barcode: product?.barcode ?? '',
      category: product?.category ?? '',
      description: product?.description ?? '',
      base_price: product?.base_price ?? '',
      status: 'UPCOMING',
    },
  });

  const submit = handleSubmit((values) => {
    const callbacks = {
      onSuccess: () => {
        // Allowed, but easy to do by accident: say it again once it is saved.
        if (isZeroPrice(values.base_price)) {
          toast.warning(`${values.name} is saved with a price of ${formatMoney('0')}, so it will be sold for free.`, {
            key: 'zero-price',
          });
        }
        onClose();
      },
      onError: (error: unknown) => setFormError(applyApiError(error, setError, FIELDS)),
    };
    const payload = toProductPayload(values);
    if (product) update.mutate(payload, callbacks);
    else create.mutate({ ...payload, sku: values.sku, status: values.status }, callbacks);
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      {formError && (
        <p role="alert" className="rounded-ui border border-danger p-3 text-sm text-danger">
          {formError}
        </p>
      )}
      <TextField label="Name" error={errors.name?.message} {...register('name')} />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="SKU" disabled={!!product} error={errors.sku?.message} {...register('sku')} />
        <TextField label="Barcode (optional)" error={errors.barcode?.message} {...register('barcode')} />
        <TextField label="Category" error={errors.category?.message} {...register('category')} />
        <TextField
          label="Base price"
          inputMode="decimal"
          error={errors.base_price?.message}
          warning={isZeroPrice(watch('base_price')) ? 'A price of 0 means this product is sold for free.' : undefined}
          {...register('base_price')}
        />
      </div>
      {!product && (
        <Select label="Starting status" error={errors.status?.message} {...register('status')}>
          <option value="UPCOMING">Upcoming (not for sale yet)</option>
          <option value="ACTIVE">Active (on sale)</option>
        </Select>
      )}
      <TextArea label="Description (optional)" error={errors.description?.message} {...register('description')} />
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {product ? 'Save changes' : 'Create product'}
        </Button>
      </div>
    </form>
  );
}
