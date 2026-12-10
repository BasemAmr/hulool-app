import { QueryClient } from '@tanstack/react-query';
import axios from 'axios';

// Lives in its own module (not App.tsx) because api/client.ts must clear this cache when the
// session ends, and client.ts cannot import App.tsx without a cycle.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      refetchOnWindowFocus: false,
      refetchOnMount: true,
      // 401 and 403 are answers, not glitches: the interceptor in client.ts already probed the session
      // (401) or the server said "not allowed" (403). Repeating them only multiplies requests, and
      // for a dead session it would keep the polling panels alive.
      retry: (failureCount, error) => {
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        return status !== 401 && status !== 403 && failureCount < 2;
      },
    },
    mutations: {}
  },
});
