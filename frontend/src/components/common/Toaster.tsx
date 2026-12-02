import { CheckCircle2, XCircle } from 'lucide-react';
import { cn } from '@/lib/cn';
import { toast, useToasts } from '@/lib/toast';

/** Shows the messages from toast.success / toast.error. Mounted once, in the root route. */
export function Toaster() {
  const toasts = useToasts();
  return (
    <div className="toaster" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.kind === 'error' ? 'alert' : 'status'}
          className={cn('toast', t.kind === 'error' ? 'toast-error' : 'toast-success')}
        >
          {t.kind === 'error' ? <XCircle className="size-5 shrink-0" /> : <CheckCircle2 className="size-5 shrink-0" />}
          <span className="flex-1">{t.message}</span>
          <button type="button" className="text-sm underline" onClick={() => toast.dismiss(t.id)}>
            Dismiss
          </button>
        </div>
      ))}
    </div>
  );
}
