import { useEffect, useRef, useSyncExternalStore } from 'react';
import { WifiOff } from 'lucide-react';
import { toast } from '@/lib/toast';

const subscribe = (listener: () => void) => {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
};

/** True while the browser believes it has a network connection. */
const useOnline = () =>
  useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true
  );

/**
 * Tells the person when the connection goes and when it comes back. While offline a notice stays at the top of
 * the page (a toast would disappear while they are still stuck); the going and the coming back are also toasts.
 * Queries refetch by themselves on reconnect, so the screens catch up without a reload.
 */
export function ConnectionBanner() {
  const online = useOnline();
  const wasOffline = useRef(false);

  useEffect(() => {
    if (!online) {
      wasOffline.current = true;
      toast.warning('You are offline. Nothing can be saved until the connection is back.', { key: 'connection' });
    } else if (wasOffline.current) {
      wasOffline.current = false;
      toast.success('Back online.', { key: 'connection' });
    }
  }, [online]);

  if (online) return null;
  return (
    <p
      role="status"
      className="mb-4 flex items-center gap-2 rounded-ui border border-warning bg-warning/10 p-3 text-sm"
    >
      <WifiOff className="size-4 shrink-0 text-warning" aria-hidden />
      You are offline. What is on screen may be out of date, and nothing can be saved until the connection is back.
    </p>
  );
}
