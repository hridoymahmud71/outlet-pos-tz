import { formatDateTime, formatMoney } from '@/lib/format';
import type { Product } from '@/types/api';
import { DetailList, Mono } from '@/components/common/DetailList';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PRODUCT_STATUS_HELP } from '../status';

/** Everything about one product, read-only. Presentational. */
export function ProductDetails({ product }: { product: Product }) {
  return (
    <DetailList
      items={[
        { label: 'Name', value: product.name },
        { label: 'Slug', value: <Mono>{product.slug}</Mono> },
        { label: 'SKU', value: <Mono>{product.sku}</Mono> },
        { label: 'Barcode', value: product.barcode && <Mono>{product.barcode}</Mono> },
        { label: 'Category', value: product.category },
        { label: 'Base price', value: formatMoney(product.base_price) },
        {
          label: 'Status',
          value: (
            <div className="space-y-1">
              <StatusBadge status={product.status} />
              <p className="text-xs text-muted">{PRODUCT_STATUS_HELP[product.status]}</p>
            </div>
          ),
        },
        { label: 'Status changed', value: formatDateTime(product.status_changed_at) },
        { label: 'Created', value: formatDateTime(product.created_at) },
        { label: 'Description', value: product.description },
      ]}
    />
  );
}
