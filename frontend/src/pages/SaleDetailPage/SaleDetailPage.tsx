import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { SaleHeader } from '@/features/sales/components/SaleHeader';
import { SaleSummary } from '@/features/sales/components/SaleSummary';
import { VoidSaleDialog } from '@/features/sales/components/VoidSaleDialog';
import { useSale } from '@/features/sales/hooks';
import { useOutletName } from '@/hooks/useOutletName';
import { usePageTitle } from '@/hooks/usePageTitle';
import { PERM } from '@/lib/permissions';
import { useCan } from '@/store/hooks';
import { ErrorState, LoadingState } from '@/components/common/PageStates';
import { ReceiptView } from '@/components/common/ReceiptView';
import { useSaleDetailPage } from './saleDetail.context';
import { SaleDetailProvider } from './SaleDetailProvider';

export function SaleDetailPage() {
  return (
    <SaleDetailProvider>
      <SaleDetailContent />
    </SaleDetailProvider>
  );
}

const BackLink = ({ outletSlug }: { outletSlug: string }) => (
  <Link
    to="/outlet/$outletSlug/sales"
    params={{ outletSlug }}
    search={{}}
    className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
  >
    <ArrowLeft className="size-4" /> All sales
  </Link>
);

/** A receipt number that is not a whole number cannot exist, so no request is made for it. */
function SaleDetailContent() {
  const { outletSlug, receiptNo } = useSaleDetailPage();
  if (!Number.isInteger(receiptNo)) return <NoSuchReceipt outletSlug={outletSlug} />;
  return <LoadedSale />;
}

function NoSuchReceipt({ outletSlug }: { outletSlug: string }) {
  usePageTitle('Receipt');
  return (
    <div>
      <BackLink outletSlug={outletSlug} />
      <ErrorState error={new Error('Sale not found')} />
    </div>
  );
}

/** Loads the receipt and decides what to show; wires the page context to the feature components. */
function LoadedSale() {
  const { outletSlug, receiptNo, dialog, openVoid, closeDialog } = useSaleDetailPage();
  const sale = useSale(outletSlug, receiptNo);
  const can = useCan();
  const outletName = useOutletName(outletSlug);
  usePageTitle(sale.data ? `Receipt ${sale.data.receipt_code}` : 'Receipt');

  if (sale.isPending) return <LoadingState label="Loading receipt" />;
  if (sale.isError) {
    return (
      <div>
        <BackLink outletSlug={outletSlug} />
        <ErrorState error={sale.error} onRetry={() => void sale.refetch()} />
      </div>
    );
  }
  return (
    <div>
      <SaleHeader
        outletSlug={outletSlug}
        sale={sale.data}
        canVoid={can(PERM.SALES_VOID)}
        onVoid={openVoid}
        onPrint={() => window.print()}
      />
      <div className="grid items-start gap-4 lg:grid-cols-[22rem_1fr]">
        <div className="card p-4">
          <ReceiptView sale={sale.data} outletName={outletName} />
        </div>
        <div className="no-print">
          <SaleSummary sale={sale.data} />
        </div>
      </div>
      <VoidSaleDialog open={dialog.kind === 'void'} outletSlug={outletSlug} sale={sale.data} onClose={closeDialog} />
    </div>
  );
}
