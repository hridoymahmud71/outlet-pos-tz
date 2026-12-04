import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useProductList } from '@/features/products/hooks';
import { useDebounce } from '@/hooks/useDebounce';
import { formatMoney } from '@/lib/format';
import { applyApiError } from '@/lib/forms';
import { isZeroPrice } from '@/lib/price';
import { toast } from '@/lib/toast';
import type { OutletAssignment, Product } from '@/types/api';
import { EntityImage } from '@/components/common/EntityImage';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { TextField } from '@/components/ui/TextField';
import { useAssignProduct } from '../hooks';
import { assignmentFormSchema, toAssignInput, type AssignmentFormValues } from '../schemas';

interface Props {
  open: boolean;
  outletSlug: string;
  /** The assignment to edit, or undefined to assign a new product. */
  assignment?: OutletAssignment;
  onClose: () => void;
}

export function AssignProductDialog({ open, outletSlug, assignment, onClose }: Props) {
  return (
    <Modal isOpen={open} title={assignment ? `Edit ${assignment.name}` : 'Assign a product'} onClose={onClose}>
      {/* Mounted only while open, so the form starts fresh every time. */}
      <AssignForm outletSlug={outletSlug} assignment={assignment} onClose={onClose} />
    </Modal>
  );
}

function AssignForm({ outletSlug, assignment, onClose }: Omit<Props, 'open'>) {
  const [chosen, setChosen] = useState<Product | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const assign = useAssignProduct(outletSlug);
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors },
  } = useForm<AssignmentFormValues>({
    resolver: zodResolver(assignmentFormSchema),
    defaultValues: { price_override: assignment?.price_override ?? '', is_active: assignment?.is_active ?? true },
  });

  const productSlug = assignment?.product_slug ?? chosen?.slug;
  const basePrice = assignment?.base_price ?? chosen?.base_price;

  const submit = handleSubmit((values) => {
    if (!productSlug) return;
    assign.mutate(
      { productSlug, ...toAssignInput(values) },
      {
        onSuccess: () => {
          // Allowed, but easy to do by accident: say it again once it is saved.
          if (isZeroPrice(values.price_override)) {
            const name = assignment?.name ?? chosen?.name ?? 'This product';
            toast.warning(`${name} is saved with a price of ${formatMoney('0')} here, so this outlet sells it for free.`, {
              key: 'zero-price',
            });
          }
          onClose();
        },
        onError: (error) => setFormError(applyApiError(error, setError, ['price_override', 'is_active'])),
      }
    );
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      {formError && (
        <p role="alert" className="rounded-ui border border-danger p-3 text-sm text-danger">
          {formError}
        </p>
      )}
      {!assignment && <ProductPicker chosen={chosen} onChoose={setChosen} />}
      {productSlug && (
        <>
          <TextField
            label="Price override (optional)"
            inputMode="decimal"
            placeholder={basePrice ? `Base price ${formatMoney(basePrice)}` : undefined}
            error={errors.price_override?.message}
            warning={isZeroPrice(watch('price_override')) ? 'A price of 0 means this outlet sells the product for free.' : undefined}
            {...register('price_override')}
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...register('is_active')} />
            Sell this product at this outlet
          </label>
        </>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={!productSlug} loading={assign.isPending}>
          {assignment ? 'Save changes' : 'Assign product'}
        </Button>
      </div>
    </form>
  );
}

/** Search the master catalog and pick one product. Discontinued products cannot be newly assigned. */
function ProductPicker({ chosen, onChoose }: { chosen: Product | null; onChoose: (product: Product) => void }) {
  const [text, setText] = useState('');
  const search = useDebounce(text.trim(), 300);
  const products = useProductList({ search: search || undefined, limit: 8 });
  const candidates = products.data?.items.filter((product) => product.status !== 'DISCONTINUED') ?? [];

  return (
    <fieldset className="space-y-2">
      <legend className="field-label">Product</legend>
      <input
        type="search"
        className="input"
        aria-label="Search products"
        placeholder="Name, SKU or barcode"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <ul className="max-h-56 space-y-1 overflow-y-auto">
        {products.isPending && <li className="p-2 text-sm text-muted">Loading products</li>}
        {products.isSuccess && candidates.length === 0 && (
          <li className="p-2 text-sm text-muted">No matching products</li>
        )}
        {candidates.map((product) => (
          <li key={product.slug}>
            <label className="card flex cursor-pointer items-center gap-3 p-2">
              <input
                type="radio"
                name="product"
                checked={chosen?.slug === product.slug}
                onChange={() => onChoose(product)}
              />
              <EntityImage kind="product" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{product.name}</span>
                <span className="block text-xs text-muted">
                  {product.sku} · {formatMoney(product.base_price)}
                </span>
              </span>
              <StatusBadge status={product.status} />
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
