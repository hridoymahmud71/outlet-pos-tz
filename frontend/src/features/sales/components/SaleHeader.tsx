import { Link } from '@tanstack/react-router';
import { ArrowLeft, Ban, Printer } from 'lucide-react';
import type { Sale } from '@/types/api';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/Button';

interface Props {
  outletSlug: string;
  sale: Sale;
  /** Holds the permission to void; the button still only shows for a sale that can be voided. */
  canVoid: boolean;
  onVoid: () => void;
  onPrint: () => void;
}

/** Receipt code, status and the actions for one sale, with a way back to the list. Presentational. */
export function SaleHeader({ outletSlug, sale, canVoid, onVoid, onPrint }: Props) {
  return (
    <div className="no-print mb-4">
      <Link
        to="/outlet/$outletSlug/sales"
        params={{ outletSlug }}
        search={{}}
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> All sales
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h2 className="page-title">{sale.receipt_code}</h2>
        <StatusBadge status={sale.status} />
        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={onPrint} iconLeft={<Printer className="size-4" />}>
            Print receipt
          </Button>
          {canVoid && sale.status === 'COMPLETED' && (
            <Button variant="destructive" onClick={onVoid} iconLeft={<Ban className="size-4" />}>
              Void sale
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
