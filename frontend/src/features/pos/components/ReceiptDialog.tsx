import { Printer } from 'lucide-react';
import { formatDateTime, formatMoney } from '@/lib/format';
import type { Sale } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

interface Props {
  /** The sale to show; the dialog is closed when null. */
  sale: Sale | null;
  outletName: string;
  onClose: () => void;
}

/** The receipt of a finished sale, with a print button (80 mm paper). Presentational. */
export function ReceiptDialog({ sale, outletName, onClose }: Props) {
  return (
    <Modal isOpen={!!sale} title={sale ? `Sale ${sale.receipt_code}` : ''} onClose={onClose} size="sm">
      {sale && (
        <div className="space-y-4">
          <div className="receipt-print space-y-2 text-sm">
            <div className="text-center">
              <p className="font-semibold">{outletName}</p>
              <p className="text-xs text-muted">Receipt {sale.receipt_code}</p>
              <p className="text-xs text-muted">{formatDateTime(sale.created_at)}</p>
              {sale.cashier && <p className="text-xs text-muted">Served by {sale.cashier.name}</p>}
            </div>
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
          <div className="no-print flex justify-end gap-2">
            <Button variant="outline" onClick={() => window.print()} iconLeft={<Printer className="size-4" />}>
              Print
            </Button>
            <Button onClick={onClose}>New sale</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
