import apiClient from "./apiClient";

export interface BacktestStrategy {
  id: string;
  name: string;
  description: string;
  /** "crypto" (Binance) or "cse" (needs a stock symbol). */
  market: "crypto" | "cse";
  timeframe: string;
  /** Runs as a live paper bot today. */
  isLive: boolean;
}

export interface BacktestRequest {
  strategyId: string;
  symbol?: string;
  /** yyyy-MM-dd */
  from: string;
  /** yyyy-MM-dd */
  to: string;
  initialBalance?: number;
}

export interface BacktestEquityPoint {
  time: string;
  equity: number;
  benchmark: number;
}

export interface BacktestTrade {
  time: string;
  symbol: string;
  side: "BUY" | "SELL";
  quantity: number;
  price: number;
  fee: number;
  realizedPnl: number | null;
  reason: string;
}

export interface BacktestResult {
  from: string;
  to: string;
  initialBalance: number;
  costPerSide: number;
  finalEquity: number;
  returnPercent: number;
  annualizedReturnPercent: number | null;
  maxDrawdownPercent: number;
  benchmarkSymbol: string;
  benchmarkFinal: number;
  benchmarkReturnPercent: number;
  benchmarkMaxDrawdownPercent: number;
  vsBenchmarkPercent: number;
  buys: number;
  sells: number;
  winRatePercent: number | null;
  feesPaid: number;
  exposurePercent: number;
  equity: BacktestEquityPoint[];
  /** Newest first, up to 200. */
  trades: BacktestTrade[];
}

export const backtestService = {
  async strategies(): Promise<BacktestStrategy[]> {
    const res = await apiClient.get<BacktestStrategy[]>("/backtests/strategies");
    return res.data;
  },

  async run(input: BacktestRequest): Promise<BacktestResult> {
    // Long ranges fetch thousands of candles from Binance on the first run.
    const res = await apiClient.post<BacktestResult>("/backtests/run", input, { timeout: 180_000 });
    return res.data;
  },
};
