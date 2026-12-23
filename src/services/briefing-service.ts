import apiClient from "./apiClient";

/** The morning portfolio briefing (Telegram + push). */
export interface BriefingSettings {
  enabled: boolean;
  /** Colombo time, "HH:mm". */
  sendAt: string;
  weekdaysOnly: boolean;
  viaTelegram: boolean;
  viaPush: boolean;
  /** Read-only: whether the profile has a Telegram chat linked. */
  telegramLinked: boolean;
}

export interface BriefingPreview {
  date: string;
  holdingCount: number;
  pushTitle: string;
  pushBody: string;
  /** The full briefing exactly as Telegram receives it. */
  text: string;
}

export const briefingService = {
  async getSettings(): Promise<BriefingSettings> {
    const res = await apiClient.get<BriefingSettings>("/briefing/settings");
    return res.data;
  },

  async saveSettings(input: BriefingSettings): Promise<BriefingSettings> {
    const res = await apiClient.put<BriefingSettings>("/briefing/settings", input);
    return res.data;
  },

  async preview(): Promise<BriefingPreview> {
    const res = await apiClient.get<BriefingPreview>("/briefing/preview");
    return res.data;
  },

  async sendTest(): Promise<string> {
    const res = await apiClient.post<{ message: string }>("/briefing/send-test");
    return res.data.message;
  },
};
