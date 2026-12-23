import apiClient from "./apiClient";

export type IncomeYearBasis = "tax" | "calendar";

export interface IncomeDividendRow {
  portfolio: string;
  symbol: string;
  company: string;
  recordDate: string;
  paymentDate: string | null;
  shares: number;
  perShare: number;
  gross: number;
  taxWithheld: number;
  net: number;
}

export interface IncomeSaleRow {
  portfolio: string;
  currency: string;
  date: string;
  symbol: string;
  quantity: number;
  price: number;
  fees: number;
  proceeds: number;
  realizedProfitLoss: number;
}

export interface IncomeTotals {
  currency: string;
  dividendsGross: number;
  dividendTax: number;
  dividendsNet: number;
  realizedGains: number;
  realizedLosses: number;
  netRealized: number;
  feesPaid: number;
  sales: number;
}

export interface IncomeReport {
  label: string;
  from: string;
  to: string;
  dividendTaxRate: number;
  totals: IncomeTotals[];
  dividends: IncomeDividendRow[];
  sales: IncomeSaleRow[];
  notes: string[];
}

export const incomeReportService = {
  async get(year: number, basis: IncomeYearBasis): Promise<IncomeReport> {
    const res = await apiClient.get<IncomeReport>("/reports/income", { params: { year, basis } });
    return res.data;
  },

  /** Downloads the report as a CSV file (through the API client, so the sign-in token is sent). */
  async downloadCsv(year: number, basis: IncomeYearBasis, label: string): Promise<void> {
    const res = await apiClient.get<Blob>("/reports/income", {
      params: { year, basis, format: "csv" },
      responseType: "blob",
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = `alertme-income-${label.replace("/", "-")}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
