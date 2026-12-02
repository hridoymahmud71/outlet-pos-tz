/**
 * Adapted from Sera UI "Slide-out Drawer" (MIT, https://github.com/seraui/seraui).
 * Changes: theme tokens, role="dialog" with aria-modal and a label, focus moves in and returns,
 * page scroll is locked while open, and the close button is our Button.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from './Button';

export type DrawerSide = 'top' | 'bottom' | 'left' | 'right';

interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Read out by screen readers. */
  label: string;
  side?: DrawerSide;
  className?: string;
  children: ReactNode;
}

const SIDE: Record<DrawerSide, string> = {
  top: 'inset-x-0 top-0 max-h-[80dvh] border-b',
  bottom: 'inset-x-0 bottom-0 max-h-[80dvh] border-t',
  left: 'inset-y-0 left-0 w-72 max-w-[88vw] border-r',
  right: 'inset-y-0 right-0 w-72 max-w-[88vw] border-l',
};

const OFFSET: Record<DrawerSide, { x?: string; y?: string }> = {
  top: { y: '-100%' },
  bottom: { y: '100%' },
  left: { x: '-100%' },
  right: { x: '100%' },
};

export function Drawer({ open, onOpenChange, label, side = 'left', className, children }: DrawerProps) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onOpenChange(false);
    document.addEventListener('keydown', onKey);
    const opener = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>('a, button')?.focus());
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, [open, onOpenChange]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="overlay"
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => onOpenChange(false)}
            aria-hidden
          />
          <motion.div
            key="panel"
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            className={cn(
              'fixed z-50 flex flex-col border-border bg-surface text-foreground shadow-xl',
              SIDE[side],
              className
            )}
            initial={OFFSET[side]}
            animate={{ x: 0, y: 0 }}
            exit={OFFSET[side]}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          >
            {children}
            <Button
              variant="ghost"
              size="sm"
              aria-label="Close"
              className="absolute right-3 top-3"
              iconLeft={<X className="size-5" />}
              onClick={() => onOpenChange(false)}
            />
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
}
