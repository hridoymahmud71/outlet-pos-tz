import { AnimatePresence } from 'framer-motion';
import { toast, useToasts } from '@/lib/toast';
import { Notification } from '@/components/ui/Notification';

/** Shows the messages from toast.success / toast.error. Mounted once, in the root route. */
export function Toaster() {
  const toasts = useToasts();
  return (
    <div className="toaster" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <Notification
            key={t.id}
            type={t.kind}
            title={t.message}
            duration={t.duration}
            stamp={t.stamp}
            onClose={() => toast.dismiss(t.id)}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}
