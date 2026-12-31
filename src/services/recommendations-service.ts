import apiClient from "./apiClient";

export type PickKind = "Trade" | "LongTermHold" | "HoldingReview";
export type PickStatus =
  | "Waiting"
  | "Entered"
  | "HitTarget"
  | "HitStop"
  | "Expired"
  | "Missed"
  | "Reviewed";
export type Verdict = "Hold" | "Add" | "Trim" | "Sell";

export interface PickReason {
  code: string;
  text: string;
  value: number | null;
}

/** One saved CSE pick or holding review. Nothing is traded: picks are graded against later prices. */
export interface Pick {
  id: number;
  symbol: string;
  kind: PickKind;
  status: PickStatus;
  verdict: Verdict | null;
  sessionDate: string;
  priceAtCreate: number;
  buyPrice: number | null;
  targetPrice: number | null;
  stopLoss: number | null;
  /** % after the 1.12% fee on each side. */
  netGainAtTargetPercent: number | null;
  netLossAtStopPercent: number | null;
  buyBy: string | null;
  holdUntil: string | null;
  score: number;
  confidence: "Low" | "Medium" | "High";
  reasons: PickReason[];
  sector: string | null;
  ruleVersion: string;
  enteredOn: string | null;
  entryPrice: number | null;
  closedOn: string | null;
  exitPrice: number | null;
  closeReason: string | null;
  dividendsReceived: number | null;
  netReturnPercent: number | null;
  aspiReturnPercent: number | null;
  beatAspi: boolean | null;
  lastPrice: number | null;
  unrealisedPercent: number | null;
}

export interface ScoreLine {
  group: string;
  closed: number;
  beatAspi: number;
  profitable: number;
  avgNetReturnPercent: number | null;
  avgAspiReturnPercent: number | null;
}

export interface Scoreboard {
  openPicks: number;
  waitingPicks: number;
  enteredPicks: number;
  missed: number;
  byKind: ScoreLine[];
  byConfidence: ScoreLine[];
  bySignal: ScoreLine[];
  byVerdict: ScoreLine[];
  ruleVersions: string[];
}

export interface RecommendationSettings {
  minDividendYieldPercent: number;
  minDividendYears: number;
  minMedianTurnoverLkr: number;
  minNetGainPercent: number;
  maxStopTradePercent: number;
  maxStopHoldPercent: number;
  maxTradePicksPerDay: number;
  maxLongTermPicksPerDay: number;
  maxOpenPicksPerSector: number;
  ruleVersion: string;
}

export const recommendationsService = {
  async picks(status: "open" | "closed" | "all" = "open", kind: "trade" | "hold" | "all" = "all"): Promise<Pick[]> {
    const res = await apiClient.get<Pick[]>("/recommendations", { params: { status, kind, take: 200 } });
    return res.data;
  },

  async holdings(): Promise<Pick[]> {
    const res = await apiClient.get<Pick[]>("/recommendations/holdings");
    return res.data;
  },

  async scoreboard(): Promise<Scoreboard> {
    const res = await apiClient.get<Scoreboard>("/recommendations/scoreboard");
    return res.data;
  },

  async settings(): Promise<RecommendationSettings> {
    const res = await apiClient.get<RecommendationSettings>("/recommendations/settings");
    return res.data;
  },
};

// ── Crypto ───────────────────────────────────────────────────────────────────

export type CryptoPickStatus = "Waiting" | "Entered" | "HitTarget" | "HitStop" | "Expired" | "Missed";

/** One saved crypto pick (any liquid Binance USDT coin). Nothing is traded: picks are graded against later candles. */
export interface CryptoPick {
  id: number;
  /** Binance pair, e.g. SOLUSDT. */
  symbol: string;
  /** The coin, e.g. SOL. */
  baseAsset: string;
  status: CryptoPickStatus;
  /** UTC day whose daily candle the pick was made from. */
  candleDate: string;
  priceAtCreate: number;
  buyPrice: number;
  targetPrice: number;
  stopLoss: number;
  /** % after Binance fees and slippage on both sides. */
  netGainAtTargetPercent: number;
  netLossAtStopPercent: number;
  buyBy: string;
  holdUntil: string | null;
  medianQuoteVolume: number;
  score: number;
  confidence: "Low" | "Medium" | "High";
  reasons: PickReason[];
  ruleVersion: string;
  enteredOn: string | null;
  entryPrice: number | null;
  closedOn: string | null;
  exitPrice: number | null;
  closeReason: string | null;
  netReturnPercent: number | null;
  btcReturnPercent: number | null;
  beatBtc: boolean | null;
  lastPrice: number | null;
  unrealisedPercent: number | null;
}

export interface CryptoScoreLine {
  group: string;
  closed: number;
  beatBtc: number;
  profitable: number;
  avgNetReturnPercent: number | null;
  avgBtcReturnPercent: number | null;
}

export interface CryptoScoreboard {
  openPicks: number;
  waitingPicks: number;
  enteredPicks: number;
  missed: number;
  overall: CryptoScoreLine[];
  byResult: CryptoScoreLine[];
  byConfidence: CryptoScoreLine[];
  bySignal: CryptoScoreLine[];
  ruleVersions: string[];
}

export interface CryptoRecommendationSettings {
  ruleVersion: string;
  quoteAsset: string;
  minMedianQuoteVolume: number;
  minHistoryDays: number;
  maxPicksPerDay: number;
  maxOpenPicks: number;
  minNetGainPercent: number;
  maxStopPercent: number;
  feePercentPerSide: number;
  slippagePercentPerSide: number;
  buyWithinDays: number;
  maxHoldDays: number;
}

export const cryptoRecommendationsService = {
  async picks(status: "open" | "closed" | "all" = "open"): Promise<CryptoPick[]> {
    const res = await apiClient.get<CryptoPick[]>("/crypto-recommendations", { params: { status, take: 200 } });
    return res.data;
  },

  async scoreboard(): Promise<CryptoScoreboard> {
    const res = await apiClient.get<CryptoScoreboard>("/crypto-recommendations/scoreboard");
    return res.data;
  },

  async settings(): Promise<CryptoRecommendationSettings> {
    const res = await apiClient.get<CryptoRecommendationSettings>("/crypto-recommendations/settings");
    return res.data;
  },
};
