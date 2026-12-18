import { QueryClient } from "@tanstack/react-query";

/**
 * One cache for the whole app. Every page renders its own AppShell, so without a shared cache the
 * header re-downloaded the symbol list and intraday prices on each navigation, and charts reloaded
 * data they had just shown. Data is reused while fresh and refetched in the background after that.
 */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Market data moves, but not every second: reuse anything younger than 30 s.
        staleTime: 30_000,
        // Keep unused results for 10 min so going back to a page is instant.
        gcTime: 10 * 60_000,
        // One retry covers a dropped connection; the API client already handles 401 → refresh.
        retry: 1,
        refetchOnWindowFocus: true,
      },
    },
  });
}
