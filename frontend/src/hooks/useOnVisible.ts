import { useEffect, type RefObject } from 'react';

/**
 * Calls `onVisible` whenever the element scrolls into view (inside any scrolling box) and `enabled`
 * is true. Used for "load more as you scroll". Where the browser has no IntersectionObserver
 * (an old browser, a test) nothing happens and the page needs its own button.
 */
export function useOnVisible(ref: RefObject<Element | null>, onVisible: () => void, enabled: boolean) {
  useEffect(() => {
    const element = ref.current;
    if (!enabled || !element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onVisible();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, onVisible, enabled]);
}
