import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import type { Product } from '@/types/api';
import { EntityImage } from '@/components/common/EntityImage';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/Button';
import { PRODUCT_TRANSITIONS } from '../status';

interface Props {
  product: Product;
  onEdit: () => void;
  onChangeStatus: () => void;
}

/** Name, status and the actions for one product, with a way back to the list. Presentational. */
export function ProductHeader({ product, onEdit, onChangeStatus }: Props) {
  return (
    <div className="mb-4">
      <Link to="/hq/products" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="size-4" /> All products
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <EntityImage kind="product" className="size-14" />
        <h2 className="page-title">{product.name}</h2>
        <StatusBadge status={product.status} />
        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={onEdit}>
            Edit
          </Button>
          {PRODUCT_TRANSITIONS[product.status].length > 0 && (
            <Button variant="outline" onClick={onChangeStatus}>
              Change status
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
