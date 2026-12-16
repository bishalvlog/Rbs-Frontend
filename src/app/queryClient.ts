import { QueryClient } from '@tanstack/react-query';
import { isProblem } from '@/api/problem';

/**
 * Query defaults from the design's query rules: 30 s stale time unless a hook says otherwise, one retry for
 * network and server errors only (a 4xx will not change on retry), and no automatic retry of mutations.
 * No refetch on window focus by default: the API is billed per request, and live data comes from the SignalR hubs
 * (see api/polling.ts). Queries that need a refresh after a long absence opt in one by one.
 */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (count, error) => count < 1 && !(isProblem(error) && error.status >= 400 && error.status < 500),
      },
      mutations: { retry: false },
    },
  });
}
