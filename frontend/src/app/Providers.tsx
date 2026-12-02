import { useEffect, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { queryClient } from '@/lib/queryClient';
import { persistor, store } from '@/store';
import { useAppSelector } from '@/store/hooks';

/** Puts the dark class on <html> from the saved choice (or the system setting). */
function ThemeSync() {
  const theme = useAppSelector((state) => state.ui.theme);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () =>
      document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && media.matches));
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);
  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <QueryClientProvider client={queryClient}>
          <ThemeSync />
          {/* Honour the system setting for reduced motion. */}
          <MotionConfig reducedMotion="user">{children}</MotionConfig>
        </QueryClientProvider>
      </PersistGate>
    </Provider>
  );
}
