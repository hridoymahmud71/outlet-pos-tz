/**
 * Adapted from Sera UI "Toast Notification" (MIT, https://github.com/seraui/seraui).
 * Sera ships only the card; our own store (lib/toast.ts) decides which cards exist and
 * removes them. Changes: theme tokens, lucide icons, role="alert" for errors.
 */
import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { Spinner } from './Spinner';
import { cn } from '@/lib/cn';

export type NotificationType = 'info' | 'success' | 'warning' | 'error' | 'loading';

interface NotificationProps {
  type: NotificationType;
  title: string;
  message?: string;
  /** Shows a progress bar that runs for this many milliseconds. */
  duration?: number;
  /** Changes when the same toast is shown again, so the progress bar starts over. */
  stamp?: number;
  onClose: () => void;
}

const CONFIG: Record<NotificationType, { tone: string; bar: string; icon: ReactNode }> = {
  info: { tone: 'border-accent/40 bg-accent/10 text-accent', bar: 'bg-accent', icon: <Info className="size-6" /> },
  success: { tone: 'border-success/40 bg-success/10 text-success', bar: 'bg-success', icon: <CheckCircle2 className="size-6" /> },
  warning: { tone: 'border-warning/40 bg-warning/10 text-warning', bar: 'bg-warning', icon: <AlertTriangle className="size-6" /> },
  error: { tone: 'border-danger/40 bg-danger/10 text-danger', bar: 'bg-danger', icon: <XCircle className="size-6" /> },
  loading: { tone: 'border-border bg-surface-2 text-muted', bar: 'bg-muted', icon: <Spinner size="md" /> },
};

export function Notification({ type, title, message, duration, stamp = 0, onClose }: NotificationProps) {
  const config = CONFIG[type];
  return (
    <motion.div
      layout
      role={type === 'error' ? 'alert' : 'status'}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24 }}
      transition={{ duration: 0.25 }}
      className="pointer-events-auto relative w-full max-w-sm overflow-hidden rounded-ui border border-border bg-surface shadow-lg"
    >
      <div className={cn('flex items-center gap-3 border-l-4 p-4', config.tone)}>
        <span className="shrink-0" aria-hidden>
          {config.icon}
        </span>
        <div className="min-w-0 flex-1 text-foreground">
          <p className="font-medium">{title}</p>
          {message && <p className="mt-1 text-sm text-muted">{message}</p>}
        </div>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={onClose}
          className="shrink-0 rounded-full p-1.5 text-muted hover:bg-surface-2 hover:text-foreground"
        >
          <X className="size-5" />
        </button>
      </div>
      {duration && (
        <motion.div
          key={stamp}
          aria-hidden
          className={cn('absolute bottom-0 left-0 h-1', config.bar)}
          initial={{ width: '100%' }}
          animate={{ width: 0 }}
          transition={{ duration: duration / 1000, ease: 'linear' }}
        />
      )}
    </motion.div>
  );
}
