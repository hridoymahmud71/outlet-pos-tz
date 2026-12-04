/**
 * Adapted from Sera UI "Modal" (MIT, https://github.com/seraui/seraui).
 * Changes: theme tokens instead of fixed colours; role="dialog", aria-modal and a label;
 * focus moves into the box and returns to the opener; the page behind keeps its pointer
 * events (Sera disables them on <body>, which also blocks automated clicks and extensions);
 * on phones the box is a bottom sheet.
 */
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from './Button';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl';
export type ModalAnimation = 'scale' | 'slide' | 'fade' | 'bounce';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: ModalSize;
  animation?: ModalAnimation;
}

const SIZE: Record<ModalSize, string> = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
  xl: 'sm:max-w-4xl',
};

const spring = (damping: number, stiffness: number) => ({ type: 'spring' as const, damping, stiffness });
const exit = { duration: 0.2 };

const VARIANTS: Record<ModalAnimation, Variants> = {
  scale: {
    hidden: { opacity: 0, scale: 0.75, y: 20 },
    visible: { opacity: 1, scale: 1, y: 0, transition: spring(25, 300) },
    exit: { opacity: 0, scale: 0.75, y: 20, transition: exit },
  },
  slide: {
    hidden: { opacity: 0, y: -50, scale: 0.95 },
    visible: { opacity: 1, y: 0, scale: 1, transition: spring(20, 300) },
    exit: { opacity: 0, y: -30, scale: 0.95, transition: exit },
  },
  fade: {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { duration: 0.3, ease: 'easeOut' } },
    exit: { opacity: 0, transition: exit },
  },
  bounce: {
    hidden: { opacity: 0, scale: 0.3, rotate: -10 },
    visible: { opacity: 1, scale: 1, rotate: 0, transition: spring(15, 400) },
    exit: { opacity: 0, scale: 0.3, rotate: 10, transition: exit },
  },
};

export function Modal({ isOpen, onClose, title, children, size = 'md', animation = 'scale' }: ModalProps) {
  const titleId = useId();
  const box = useRef<HTMLDivElement>(null);

  // Lock page scroll, close on Escape, and put focus inside while open.
  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const opener = document.activeElement as HTMLElement | null;
    // A field marked data-autofocus gets the focus first (the one a person will type in); else the first control.
    const frame = requestAnimationFrame(() =>
      (
        box.current?.querySelector<HTMLElement>('[data-autofocus]') ??
        box.current?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])')
      )?.focus()
    );
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, [isOpen, onClose]);

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
          initial="hidden"
          animate="visible"
          exit="exit"
          variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 }, exit: { opacity: 0 } }}
          transition={{ duration: 0.2 }}
        >
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} aria-hidden />
          <motion.div
            ref={box}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            variants={VARIANTS[animation]}
            className={cn(
              'relative max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl bg-surface text-foreground shadow-xl',
              'border border-border sm:rounded-ui',
              SIZE[size]
            )}
          >
            <div className="flex items-center justify-between border-b border-border p-4">
              <h2 id={titleId} className="text-lg font-semibold">
                {title}
              </h2>
              <Button variant="ghost" size="sm" data-close aria-label="Close" onClick={onClose} iconLeft={<X className="size-5" />} />
            </div>
            <div className="p-4">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
