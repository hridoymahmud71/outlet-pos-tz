import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { createProduct, updateProduct, type ProductInput } from '@/api/products';
import { fieldErrors, toApiError } from '@/lib/errors';
import { toast } from '@/lib/toast';
import type { Product } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Select } from '@/components/ui/Select';
import { TextArea } from '@/components/ui/TextArea';
import { TextField } from '@/components/ui/TextField';

const FIELDS = ['name', 'sku', 'barcode', 'category', 'description', 'base_price'] as const;

const shared = {
  name: z.string().trim().min(2, 'At least 2 characters').max(160, 'At most 160 characters'),
  category: z.string().trim().min(2, 'At least 2 characters').max(60, 'At most 60 characters'),
  barcode: z.union([z.literal(''), z.string().trim().regex(/^[A-Za-z0-9-]{4,40}$/, '4 to 40 letters, digits or dashes')]),
  description: z.string().trim().max(2000, 'At most 2000 characters'),
  base_price: z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/, 'Enter an amount like 1850 or 1850.50'),
};

const createSchema = z.object({
  ...shared,
  sku: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{1,39}$/, '2 to 40 characters: letters, digits, dot, dash, underscore'),
  status: z.enum(['UPCOMING', 'ACTIVE']),
});
const editSchema = z.object({ ...shared, sku: z.string().optional(), status: z.string().optional() });
type FormValues = z.infer<typeof createSchema>;

interface Props {
  /** The product to edit, or undefined to create a new one. */
  product?: Product;
  open: boolean;
  onClose: () => void;
}

export function ProductFormDialog({ product, open, onClose }: Props) {
  return (
    <Dialog open={open} title={product ? `Edit ${product.name}` : 'New product'} onClose={onClose}>
      {/* Mounted only while open, so the form starts fresh every time. */}
      <ProductForm product={product} onClose={onClose} />
    </Dialog>
  );
}

function ProductForm({ product, onClose }: Pick<Props, 'product' | 'onClose'>) {
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(product ? editSchema : createSchema) as never,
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

  const save = useMutation({
    mutationFn: (values: FormValues) => {
      const body = {
        name: values.name,
        barcode: values.barcode || null,
        category: values.category,
        description: values.description || null,
        base_price: values.base_price,
      };
      if (product) return updateProduct(product.slug, body);
      return createProduct({ ...body, sku: values.sku, status: values.status } satisfies ProductInput);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success(product ? 'Product updated' : 'Product created');
      onClose();
    },
    onError: (error) => {
      const apiError = toApiError(error);
      const mapped = fieldErrors(apiError.errors, FIELDS);
      const names = Object.keys(mapped) as (keyof FormValues)[];
      names.forEach((name) => setError(name, { message: mapped[name] }));
      setFormError(names.length ? null : apiError.message);
    },
  });

  return (
    <form onSubmit={handleSubmit((values) => save.mutate(values))} noValidate className="space-y-3">
      {formError && (
        <p role="alert" className="rounded-ui border border-danger p-3 text-sm text-danger">
          {formError}
        </p>
      )}
      <TextField label="Name" error={errors.name?.message} {...register('name')} />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label="SKU"
          disabled={!!product}
          error={errors.sku?.message}
          {...register('sku')}
        />
        <TextField label="Barcode (optional)" error={errors.barcode?.message} {...register('barcode')} />
        <TextField label="Category" error={errors.category?.message} {...register('category')} />
        <TextField
          label="Base price"
          inputMode="decimal"
          error={errors.base_price?.message}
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
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          {product ? 'Save changes' : 'Create product'}
        </Button>
      </div>
    </form>
  );
}
