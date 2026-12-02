import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

interface Props {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  /** Red button, for something that cannot be undone. */
  destructive?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** "Are you sure?" for a single action. Presentational: the caller decides what confirming does. */
export function ConfirmDialog({ open, title, children, confirmLabel, destructive, onConfirm, onClose }: Props) {
  return (
    <Modal isOpen={open} title={title} onClose={onClose} size="sm">
      <div className="space-y-3">
        <div className="text-sm text-muted">{children}</div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={destructive ? 'destructive' : 'default'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
