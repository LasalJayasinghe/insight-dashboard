import apiClient from "./apiClient";

/** Smarter alerts on holdings: automatic notifications about what the user holds. */
export interface HoldingAlertSettings {
  enabled: boolean;
  /** Daily move in percent that notifies (either direction). Null = off. */
  percentMoveThreshold: number | null;
  /** Today's CSE volume as a multiple of the 20-day average. Null = off. */
  volumeSpikeMultiplier: number | null;
  fiftyTwoWeekBreaks: boolean;
  newDividends: boolean;
  holdingNews: boolean;
  /** 1–10: only news at least this important. */
  minNewsImportance: number;
}

export type HoldingAlertKind =
  | "PercentMove"
  | "VolumeSpike"
  | "FiftyTwoWeekHigh"
  | "FiftyTwoWeekLow"
  | "Dividend"
  | "News";

/** One holding alert that was sent (also by Telegram and push). */
export interface HoldingAlertEvent {
  id: number;
  symbol: string;
  kind: HoldingAlertKind;
  title: string;
  body: string;
  sentAt: string;
}

export const holdingAlertsService = {
  async getSettings(): Promise<HoldingAlertSettings> {
    const res = await apiClient.get<HoldingAlertSettings>("/holding-alerts/settings");
    return res.data;
  },

  async saveSettings(input: HoldingAlertSettings): Promise<HoldingAlertSettings> {
    const res = await apiClient.put<HoldingAlertSettings>("/holding-alerts/settings", input);
    return res.data;
  },

  async events(limit = 20, days = 7): Promise<HoldingAlertEvent[]> {
    const res = await apiClient.get<HoldingAlertEvent[]>("/holding-alerts/events", {
      params: { limit, days },
    });
    return Array.isArray(res.data) ? res.data : [];
  },
};
