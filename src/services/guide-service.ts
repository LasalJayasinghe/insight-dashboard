import apiClient from "./apiClient";

/** How the user left the welcome guide last time. */
export type GuideStatus = "new" | "later" | "completed" | "skipped";

export interface GuideState {
  status: GuideStatus;
  /** The "Show the welcome guide" preference. */
  showOnStart: boolean;
  /** Open the guide on this visit. */
  shouldShow: boolean;
  completedAt: string | null;
}

/** Send one of the two: how the guide was left, or the preference toggle. */
export type GuideUpdate =
  | { status: Exclude<GuideStatus, "new">; showOnStart?: never }
  | { showOnStart: boolean; status?: never };

export const guideService = {
  async get(): Promise<GuideState> {
    const res = await apiClient.get<GuideState>("/guide");
    return res.data;
  },

  async update(input: GuideUpdate): Promise<GuideState> {
    const res = await apiClient.put<GuideState>("/guide", input);
    return res.data;
  },
};
