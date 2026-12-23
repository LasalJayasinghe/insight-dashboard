import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, FileText, Info } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { isAuthenticated } from "@/lib/auth";
import { apiErrorMessage } from "@/lib/api-error";
import { cn } from "@/lib/utils";
import {
  incomeReportService,
  type IncomeReport,
  type IncomeTotals,
  type IncomeYearBasis,
} from "@/services/income-report-service";
import { portfolioService } from "@/services/portfolio-service";
import {
  HoldingDividends,
  type UpcomingDividendRow,
} from "@/components/portfolio/holding-dividends";

export const Route = createFileRoute("/income-report")({
  beforeLoad: () => {
    if (typeof window !== "undefined" && !isAuthenticated()) {
      throw redirect({ to: "/login" });
    }
  },
  head: () => ({
    meta: [
      { title: "Income — AlertMe Trading" },
      {
        name: "description",
        content:
          "Upcoming dividends on your holdings, and dividends, withholding tax, realized gains and fees for a tax year.",
      },
    ],
  }),
  component: IncomeReportPage,
});

/** The latest finished year: Sri Lanka's tax year ends on 31 March. */
function latestYear(basis: IncomeYearBasis) {
  const now = new Date();
  if (basis === "calendar") return now.getFullYear() - 1;
  return now.getMonth() >= 3 ? now.getFullYear() - 1 : now.getFullYear() - 2;
}

const yearLabel = (y: number, basis: IncomeYearBasis) =>
  basis === "tax" ? `${y}/${String((y + 1) % 100).padStart(2, "0")}` : String(y);

const amount = (v: number, currency: string) =>
  `${currency} ${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Announced dividends with a future record date, across every stock portfolio. */
async function loadUpcoming(): Promise<UpcomingDividendRow[]> {
  const stocks = (await portfolioService.list()).filter((p) => p.type === "Stocks");
  const insights = await Promise.all(
    stocks.map((p) =>
      portfolioService
        .getInsights(p.id)
        .then((i) =>
          i.upcomingDividends.map((d) => ({
            ...d,
            portfolio: stocks.length > 1 ? p.name : undefined,
            currency: p.baseCurrency,
          })),
        )
        .catch(() => [] as UpcomingDividendRow[]),
    ),
  );
  return insights.flat().sort((a, b) => a.recordDate.localeCompare(b.recordDate));
}

function UpcomingIncome() {
  const q = useQuery({
    queryKey: ["income", "upcoming-dividends"],
    queryFn: loadUpcoming,
    staleTime: 10 * 60_000,
  });
  return (
    <Card className="p-0">
      <HoldingDividends items={q.data ?? []} loading={q.isPending} currency="LKR" />
    </Card>
  );
}

function IncomeReportPage() {
  const [basis, setBasis] = useState<IncomeYearBasis>("tax");
  const [year, setYear] = useState(() => latestYear("tax"));
  const [downloading, setDownloading] = useState(false);

  const q = useQuery({
    queryKey: ["income-report", basis, year],
    queryFn: () => incomeReportService.get(year, basis),
  });

  // This year first (it may still be running), then the last 6 finished years.
  const years = Array.from({ length: 7 }, (_, i) => latestYear(basis) + 1 - i);

  const onBasis = (b: IncomeYearBasis) => {
    setBasis(b);
    setYear(latestYear(b));
  };

  const download = async () => {
    setDownloading(true);
    try {
      await incomeReportService.downloadCsv(year, basis, yearLabel(year, basis));
    } catch (e) {
      toast.error(apiErrorMessage(e, "Couldn't download the report"));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6 max-w-6xl">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Income</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Dividends coming up on your holdings, then a year's dividends and the tax withheld on
            them, realized gains and losses, and fees.
          </p>
        </div>

        <UpcomingIncome />

        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 border-t border-border pt-6">
          <h2 className="text-lg font-semibold tracking-tight">Year report</h2>
          <div className="flex flex-wrap gap-2">
            <Select value={basis} onValueChange={(v) => onBasis(v as IncomeYearBasis)}>
              <SelectTrigger className="h-9 w-44" aria-label="Year type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="tax">Tax year (Apr–Mar)</SelectItem>
                <SelectItem value="calendar">Calendar year</SelectItem>
              </SelectContent>
            </Select>
            <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
              <SelectTrigger className="h-9 w-28" aria-label="Year">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {years.map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    {yearLabel(y, basis)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              className="h-9 gap-2"
              onClick={() => void download()}
              disabled={downloading || !q.data}
            >
              <Download className="size-4" /> {downloading ? "Preparing…" : "Download CSV"}
            </Button>
          </div>
        </div>

        {q.isPending ? (
          <div className="space-y-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : q.isError ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            {apiErrorMessage(q.error, "Couldn't load the income report")}
          </Card>
        ) : (
          <Report report={q.data} />
        )}
      </div>
    </AppShell>
  );
}

function TotalsCard({ t }: { t: IncomeTotals }) {
  const rows: [string, number, boolean?][] = [
    ["Dividends (gross)", t.dividendsGross],
    ["Tax withheld", -t.dividendTax],
    ["Dividends received", t.dividendsNet, true],
    ["Realized gains", t.realizedGains],
    ["Realized losses", t.realizedLosses],
    ["Net realized", t.netRealized, true],
    ["Fees paid", t.feesPaid],
  ];
  return (
    <Card className="p-5 gradient-card border-border shadow-card">
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{t.currency}</p>
      <dl className="mt-3 space-y-1.5 text-sm">
        {rows
          .filter(([label, v]) => v !== 0 || label === "Net realized")
          .map(([label, v, strong]) => (
            <div
              key={label}
              className={cn("flex justify-between gap-4", strong && "font-semibold")}
            >
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="tabular-nums">{amount(v, t.currency)}</dd>
            </div>
          ))}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">{t.sales} sales</p>
    </Card>
  );
}

function Report({ report: r }: { report: IncomeReport }) {
  const empty = r.dividends.length === 0 && r.sales.length === 0;

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        {r.label}: {day(r.from)} to {day(r.to)}
      </p>

      {empty ? (
        <Card className="p-10 flex flex-col items-center text-center gap-2">
          <FileText className="size-6 text-muted-foreground" />
          <p className="font-medium">No dividends or sales in this year</p>
          <p className="text-sm text-muted-foreground">
            Pick another year, or check that your trades are recorded.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {r.totals.map((t) => (
            <TotalsCard key={t.currency} t={t} />
          ))}
        </div>
      )}

      {r.dividends.length > 0 && (
        <Card className="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-border font-medium">Dividends</div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Stock</TableHead>
                  <TableHead>Record date</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead className="text-right">Shares</TableHead>
                  <TableHead className="text-right">Per share</TableHead>
                  <TableHead className="text-right">Gross</TableHead>
                  <TableHead className="text-right">Tax</TableHead>
                  <TableHead className="text-right">Net</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {r.dividends.map((d, i) => (
                  <TableRow key={`${d.portfolio}-${d.symbol}-${d.recordDate}-${i}`}>
                    <TableCell>
                      <span className="font-medium">{d.symbol.split(".")[0]}</span>
                      <p className="text-xs text-muted-foreground truncate max-w-56">
                        {d.portfolio}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{day(d.recordDate)}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {d.paymentDate ? day(d.paymentDate) : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {d.shares.toLocaleString("en-US")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {d.perShare.toLocaleString("en-US")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {amount(d.gross, "LKR")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {amount(d.taxWithheld, "LKR")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium">
                      {amount(d.net, "LKR")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {r.sales.length > 0 && (
        <Card className="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-border font-medium">Sales</div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Symbol</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Fees</TableHead>
                  <TableHead className="text-right">Realized P/L</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {r.sales.map((s, i) => (
                  <TableRow key={`${s.date}-${s.symbol}-${i}`}>
                    <TableCell className="whitespace-nowrap">{day(s.date)}</TableCell>
                    <TableCell>
                      <span className="font-medium">{s.symbol.split(".")[0]}</span>
                      <p className="text-xs text-muted-foreground truncate max-w-56">
                        {s.portfolio}
                      </p>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {s.quantity.toLocaleString("en-US")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {s.price.toLocaleString("en-US", { maximumFractionDigits: 4 })}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {amount(s.fees, s.currency)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right tabular-nums font-medium",
                        s.realizedProfitLoss > 0 && "text-success",
                        s.realizedProfitLoss < 0 && "text-destructive",
                      )}
                    >
                      {amount(s.realizedProfitLoss, s.currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {r.notes.length > 0 && (
        <Card className="p-4 flex gap-3 text-xs text-muted-foreground">
          <Info className="size-4 shrink-0 mt-0.5" />
          <ul className="space-y-1">
            {r.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
