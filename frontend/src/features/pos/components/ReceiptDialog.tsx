import { Printer } from 'lucide-react';
import type { Sale } from '@/types/api';
import { ReceiptView } from '@/components/common/ReceiptView';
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
          <ReceiptView sale={sale} outletName={outletName} />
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
