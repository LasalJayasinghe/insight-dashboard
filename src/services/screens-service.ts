import apiClient from "./apiClient";

export type ScreenField =
  | "Price"
  | "ChangePercent"
  | "PriceToEarnings"
  | "PriceToBook"
  | "DividendYield"
  | "Roe"
  | "DebtToEquity"
  | "MarketCapMn"
  | "TurnoverMn"
  | "BelowHigh52Percent";

export type ScreenOp = "Gte" | "Lte";

export interface ScreenCriterion {
  field: ScreenField;
  op: ScreenOp;
  value: number;
}

/** One CSE stock that passed a screen. A null figure means it isn't known yet. */
export interface ScreenRow {
  symbol: string;
  name: string;
  price: number;
  changePercent: number;
  priceToEarnings: number | null;
  priceToBook: number | null;
  dividendYield: number | null;
  roe: number | null;
  debtToEquity: number | null;
  marketCapMn: number | null;
  turnoverMn: number | null;
  belowHigh52Percent: number | null;
}

export interface SavedScreen {
  id: number;
  name: string;
  criteria: ScreenCriterion[];
  alertOnNewMatches: boolean;
  /** Matches at the last daily check; null before the first one. */
  lastMatchCount: number | null;
  lastEvaluatedAt: string | null;
  createdAt: string;
}

export interface ScreenInput {
  name: string;
  criteria: ScreenCriterion[];
  alertOnNewMatches: boolean;
}

/** Labels and units for each field, matching GET /screens/fields. */
export const SCREEN_FIELDS: { field: ScreenField; label: string; unit: string }[] = [
  { field: "PriceToEarnings", label: "P/E", unit: "x" },
  { field: "PriceToBook", label: "P/BV", unit: "x" },
  { field: "DividendYield", label: "Dividend yield", unit: "%" },
  { field: "Roe", label: "ROE", unit: "%" },
  { field: "DebtToEquity", label: "Debt / equity", unit: "x" },
  { field: "MarketCapMn", label: "Market cap", unit: "LKR mn" },
  { field: "TurnoverMn", label: "Turnover today", unit: "LKR mn" },
  { field: "BelowHigh52Percent", label: "Below 52-week high", unit: "%" },
  { field: "Price", label: "Price", unit: "LKR" },
  { field: "ChangePercent", label: "Day change", unit: "%" },
];

export const screensService = {
  async run(criteria: ScreenCriterion[]): Promise<ScreenRow[]> {
    const res = await apiClient.post<ScreenRow[]>("/screens/run", { criteria });
    return res.data;
  },

  async list(): Promise<SavedScreen[]> {
    const res = await apiClient.get<SavedScreen[]>("/screens");
    return res.data;
  },

  async create(input: ScreenInput): Promise<SavedScreen> {
    const res = await apiClient.post<SavedScreen>("/screens", input);
    return res.data;
  },

  async update(id: number, input: ScreenInput): Promise<SavedScreen> {
    const res = await apiClient.put<SavedScreen>(`/screens/${id}`, input);
    return res.data;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`/screens/${id}`);
  },
};
