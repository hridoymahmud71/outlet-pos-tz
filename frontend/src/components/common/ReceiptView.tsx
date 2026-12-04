import { formatDateTime, formatMoney } from '@/lib/format';
import type { Sale } from '@/types/api';

interface Props {
  sale: Sale;
  outletName: string;
}

/**
 * The receipt itself, as printed on 80 mm paper (`receipt-print` is what the print styles keep).
 * Used on the till after a sale and on the receipt page. A voided sale says so, with why and when,
 * so a reprint can never be mistaken for a valid one. Presentational.
 */
export function ReceiptView({ sale, outletName }: Props) {
  return (
    <div className="receipt-print space-y-2 text-sm">
      <div className="text-center">
        <p className="font-semibold">{outletName}</p>
        <p className="text-xs text-muted">Receipt {sale.receipt_code}</p>
        <p className="text-xs text-muted">{formatDateTime(sale.created_at)}</p>
        {sale.cashier && <p className="text-xs text-muted">Served by {sale.cashier.name}</p>}
      </div>
      {sale.status === 'VOIDED' && (
        <div className="rounded-ui border border-danger p-2 text-center text-danger">
          <p className="font-semibold uppercase tracking-wide">Voided</p>
          {sale.void_reason && <p className="text-xs">{sale.void_reason}</p>}
          {sale.voided_at && <p className="text-xs">{formatDateTime(sale.voided_at)}</p>}
        </div>
      )}
      <table className="w-full">
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted">
            <th className="py-1 font-medium">Item</th>
            <th className="py-1 text-right font-medium">Qty</th>
            <th className="py-1 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody>
          {(sale.items ?? []).map((item) => (
            <tr key={item.product_slug}>
              <td className="py-1">
                {item.name}
                <div className="text-xs text-muted">{formatMoney(item.unit_price)} each</div>
              </td>
              <td className="py-1 text-right tabular-nums">{item.quantity}</td>
              <td className="py-1 text-right tabular-nums">{formatMoney(item.line_total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex items-baseline justify-between border-t border-border pt-2">
        <span className="font-medium">Total</span>
        <span className="text-lg font-semibold tabular-nums">{formatMoney(sale.total_amount)}</span>
      </div>
      <p className="text-xs text-muted">Paid by {sale.payment_method === 'CASH' ? 'cash' : 'card'}. Thank you.</p>
    </div>
  );
}
