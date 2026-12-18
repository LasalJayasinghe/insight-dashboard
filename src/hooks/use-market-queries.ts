import { queryOptions, useQuery } from "@tanstack/react-query";
import { watchlistService } from "@/services/watchlist-service";
import { stockService } from "@/services/stock-service";

/** Shared cache keys, so every screen that needs the same data reuses one request. */
export const marketKeys = {
  stockNames: ["stocks", "names"] as const,
  intraday: ["stocks", "intraday"] as const,
};

/**
 * Every CSE symbol and name. Changes only when a company lists or delists, so cached for an hour.
 * Screens that load it on demand (pickers in dialogs) use `queryClient.fetchQuery(stockOptionsQuery)`
 * and get the cached list instead of downloading it again.
 */
export const stockOptionsQuery = queryOptions({
  queryKey: marketKeys.stockNames,
  queryFn: () => watchlistService.listStockOptions(),
  staleTime: 60 * 60_000,
});

/** Latest price and change for every CSE symbol (the server refreshes these every few minutes). */
export const intradayQuery = queryOptions({
  queryKey: marketKeys.intraday,
  queryFn: () => stockService.getIntraday(),
  staleTime: 60_000,
});

export function useStockOptions(enabled = true) {
  return useQuery({ ...stockOptionsQuery, enabled });
}

export function useIntraday(enabled = true) {
  return useQuery({ ...intradayQuery, enabled });
}
