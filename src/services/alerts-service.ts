import type { AlertInput, StockAlert } from "@/lib/types";
import apiClient from "./apiClient";

type ApiAlert = {
  id: number;
  symbol: string;
  targetPrice: number;
  currentPrice: number | null;
  isAbove: boolean;
  isActive: boolean;
  createdAt: string;
};

function toAlert(a: ApiAlert): StockAlert {
  return {
    id: String(a.id),
    symbol: a.symbol,
    type: a.isAbove ? "ABOVE" : "BELOW",
    targetPrice: Number(a.targetPrice),
    currentPrice: a.currentPrice == null ? null : Number(a.currentPrice),
    status: a.isActive ? "ACTIVE" : "INACTIVE",
    createdAt: a.createdAt,
  };
}

/** An alert that fired recently (GET /alerts/recent-triggers): feeds the header's notification bell. */
export interface TriggeredAlert {
  id: number;
  symbol: string;
  label: string | null;
  targetPrice: number;
  isAbove: boolean;
  assetType: string;
  lastTriggeredAt: string;
}

export const alertsService = {
  async recentTriggers(limit = 20): Promise<TriggeredAlert[]> {
    const res = await apiClient.get<TriggeredAlert[]>("/alerts/recent-triggers", { params: { limit } });
    return Array.isArray(res.data) ? res.data : [];
  },

  async list(): Promise<StockAlert[]> {
    const res = await apiClient.get<ApiAlert[]>("/alerts");
    return res.data.map(toAlert);
  },

  async create(input: AlertInput): Promise<StockAlert> {
    const res = await apiClient.post<ApiAlert>("/alerts", {
      symbol: input.symbol,
      targetPrice: input.targetPrice,
      isAbove: input.type === "ABOVE",
      isActive: input.status === "ACTIVE",
    });
    return toAlert(res.data);
  },

  async update(id: string, input: AlertInput): Promise<StockAlert> {
    const res = await apiClient.put<ApiAlert>(`/alerts/${id}`, {
      targetPrice: input.targetPrice,
      isAbove: input.type === "ABOVE",
      isActive: input.status === "ACTIVE",
    });
    return toAlert(res.data);
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/alerts/${id}`);
  },
};
