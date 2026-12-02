import { Link } from '@tanstack/react-router';
import { formatDateTime, formatMoney } from '@/lib/format';
import type { Sale } from '@/types/api';
import { StatusBadge } from '@/components/common/StatusBadge';

interface Props {
  outletSlug: string;
  sales: Sale[];
}

/** Presentational: one row per sale, the receipt code opens the receipt. */
export function SalesTable({ outletSlug, sales }: Props) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Receipt</th>
            <th className="hidden md:table-cell">Cashier</th>
            <th className="hidden sm:table-cell">Payment</th>
            <th className="text-right">Total</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {sales.map((sale) => (
            <tr key={sale.receipt_no}>
              <td>
                <Link
                  to="/outlet/$outletSlug/sales/$receiptNo"
                  params={{ outletSlug, receiptNo: String(sale.receipt_no) }}
                  className="font-medium text-primary hover:underline"
                >
                  {sale.receipt_code}
                </Link>
                <div className="text-xs text-muted">{formatDateTime(sale.created_at)}</div>
              </td>
              <td className="hidden md:table-cell">{sale.cashier?.name ?? <span className="text-muted">Unknown</span>}</td>
              <td className="hidden sm:table-cell">{sale.payment_method === 'CASH' ? 'Cash' : 'Card'}</td>
              <td className="text-right tabular-nums">{formatMoney(sale.total_amount)}</td>
              <td>
                <StatusBadge status={sale.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
