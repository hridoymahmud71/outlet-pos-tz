import { QueryClient } from '@tanstack/react-query';
import { toApiError } from './errors';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Do not retry client mistakes (400-499); retry network and server failures once.
      retry: (count, error) => {
        const { status } = toApiError(error);
        return (status === 0 || status >= 500) && count < 1;
      },
    },
  },
});
