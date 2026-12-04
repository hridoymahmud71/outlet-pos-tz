import { formatDateTime, formatMoney } from '@/lib/format';
import type { Sale } from '@/types/api';
import { DetailList, Mono, type DetailItem } from '@/components/common/DetailList';

/** The facts of one sale beside the receipt, including who voided it and why. Presentational. */
export function SaleSummary({ sale }: { sale: Sale }) {
  const items: DetailItem[] = [
    { label: 'Receipt', value: <Mono>{sale.receipt_code}</Mono> },
    { label: 'Total', value: formatMoney(sale.total_amount) },
    { label: 'Paid by', value: sale.payment_method === 'CASH' ? 'Cash' : 'Card' },
    { label: 'Sold', value: formatDateTime(sale.created_at) },
    { label: 'Cashier', value: sale.cashier ? `${sale.cashier.name} (${sale.cashier.username})` : '' },
  ];
  if (sale.status === 'VOIDED') {
    items.push(
      { label: 'Voided', value: formatDateTime(sale.voided_at) },
      { label: 'Voided by', value: sale.voided_by ? `${sale.voided_by.name} (${sale.voided_by.username})` : '' },
      { label: 'Reason', value: sale.void_reason ?? '' }
    );
  }
  return <DetailList items={items} />;
}
