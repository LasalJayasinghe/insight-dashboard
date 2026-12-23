// Backtest any candle-based strategy over a past date range and compare it with buy and hold.
import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { FlaskConical, Play } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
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
import { apiErrorMessage } from "@/lib/api-error";
import { cn } from "@/lib/utils";
import { backtestService, type BacktestResult } from "@/services/backtest-service";

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

function defaultRange() {
  const to = new Date();
  to.setUTCDate(to.getUTCDate() - 1);
  const from = new Date(to);
  from.setUTCFullYear(from.getUTCFullYear() - 1);
  return { from: isoDay(from), to: isoDay(to) };
}

const pct = (v: number | null, signed = true) =>
  v == null ? "—" : `${signed && v > 0 ? "+" : ""}${v.toFixed(2)}%`;

const money = (v: number, currency: string) =>
  `${currency} ${v.toLocaleString("en-US", { maximumFractionDigits: currency === "LKR" ? 0 : 2 })}`;

function Stat({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-1 text-lg font-semibold tabular-nums",
          tone === "up" && "text-success",
          tone === "down" && "text-destructive",
        )}
      >
        {value}
      </p>
    </div>
  );
}

export function BacktestPanel() {
  const strategies = useQuery({
    queryKey: ["backtests", "strategies"],
    queryFn: backtestService.strategies,
    staleTime: Infinity,
  });

  const initial = defaultRange();
  const [strategyId, setStrategyId] = useState("ema-cross-btc-4h");
  const [symbol, setSymbol] = useState("");
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [showAllTrades, setShowAllTrades] = useState(false);

  const selected = strategies.data?.find((s) => s.id === strategyId);
  const isCse = selected?.market === "cse";

  const run = useMutation({
    mutationFn: backtestService.run,
    onSuccess: () => setShowAllTrades(false),
    onError: (e) => toast.error(apiErrorMessage(e, "The backtest failed")),
  });

  const onRun = () => {
    if (isCse && !symbol.trim()) return toast.error("Enter a CSE stock, e.g. JKH.");
    if (!from || !to || from >= to) return toast.error("Pick a start date before the end date.");
    run.mutate({ strategyId, symbol: isCse ? symbol.trim() : undefined, from, to });
  };

  return (
    <Card className="p-5 gradient-card border-border shadow-card space-y-5">
      <div className="flex items-start gap-3">
        <div className="size-9 rounded-md bg-muted grid place-items-center shrink-0">
          <FlaskConical className="size-4 text-muted-foreground" />
        </div>
        <div>
          <h2 className="font-semibold">Backtest a strategy</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Replay a strategy over past prices with the same code and fees as the paper bots, and
            compare it with simply buying and holding.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_auto_auto_auto] gap-3 items-end">
        <div className="space-y-1.5 min-w-0">
          <Label>Strategy</Label>
          {strategies.isPending ? (
            <Skeleton className="h-9 w-full" />
          ) : (
            <Select value={strategyId} onValueChange={setStrategyId}>
              <SelectTrigger className="h-9">
                <SelectValue placeholder="Pick a strategy" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Crypto (Binance)</SelectLabel>
                  {strategies.data
                    ?.filter((s) => s.market === "crypto")
                    .map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} · {s.timeframe}
                        {s.isLive ? " · live" : " · retired"}
                      </SelectItem>
                    ))}
                </SelectGroup>
                <SelectGroup>
                  <SelectLabel>CSE stocks</SelectLabel>
                  {strategies.data
                    ?.filter((s) => s.market === "cse")
                    .map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} · daily
                      </SelectItem>
                    ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          )}
        </div>
        {isCse && (
          <div className="space-y-1.5">
            <Label htmlFor="bt-symbol">Stock</Label>
            <Input
              id="bt-symbol"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              placeholder="JKH"
              className="h-9 w-28"
            />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="bt-from">From</Label>
          <Input
            id="bt-from"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="h-9"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bt-to">To</Label>
          <Input
            id="bt-to"
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="h-9"
          />
        </div>
        <Button onClick={onRun} disabled={run.isPending || !selected} className="h-9 gap-2">
          <Play className="size-4" /> {run.isPending ? "Running…" : "Run"}
        </Button>
      </div>
      {selected && <p className="text-xs text-muted-foreground -mt-2">{selected.description}</p>}

      {run.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : run.data ? (
        <Results
          result={run.data}
          currency={isCse ? "LKR" : "USDT"}
          showAll={showAllTrades}
          onShowAll={() => setShowAllTrades(true)}
        />
      ) : null}
    </Card>
  );
}

function Results({
  result: r,
  currency,
  showAll,
  onShowAll,
}: {
  result: BacktestResult;
  currency: string;
  showAll: boolean;
  onShowAll: () => void;
}) {
  const data = useMemo(
    () =>
      r.equity.map((p) => ({
        at: new Date(p.time).getTime(),
        strategy: p.equity,
        hold: p.benchmark,
      })),
    [r.equity],
  );
  const bench = r.benchmarkSymbol.replace(/USDT$/, "").replace(/\.N0000$/, "");
  const beat = r.vsBenchmarkPercent >= 0;
  const trades = showAll ? r.trades : r.trades.slice(0, 15);

  return (
    <div className="space-y-5">
      <p className="text-sm">
        {beat ? "Beat" : "Trailed"} buying and holding {bench} by{" "}
        <span className={cn("font-semibold", beat ? "text-success" : "text-destructive")}>
          {Math.abs(r.vsBenchmarkPercent).toFixed(2)} points
        </span>{" "}
        from{" "}
        {new Date(r.from).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}{" "}
        to{" "}
        {new Date(r.to).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}
        , after {(r.costPerSide * 100).toFixed(2)}% costs per trade side.
      </p>

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
        <Stat
          label="Return"
          value={pct(r.returnPercent)}
          tone={r.returnPercent >= 0 ? "up" : "down"}
        />
        <Stat
          label={`Hold ${bench}`}
          value={pct(r.benchmarkReturnPercent)}
          tone={r.benchmarkReturnPercent >= 0 ? "up" : "down"}
        />
        <Stat label="Per year" value={pct(r.annualizedReturnPercent)} />
        <Stat label="Worst drop" value={pct(-r.maxDrawdownPercent, false)} />
        <Stat label="Hold worst drop" value={pct(-r.benchmarkMaxDrawdownPercent, false)} />
        <Stat label="Trades" value={`${r.buys} / ${r.sells}`} />
        <Stat label="Win rate" value={pct(r.winRatePercent, false)} />
        <Stat label="Invested" value={pct(r.exposurePercent, false)} />
      </div>
      <p className="text-xs text-muted-foreground -mt-2">
        {money(r.initialBalance, currency)} became {money(r.finalEquity, currency)} (
        {money(r.benchmarkFinal, currency)} holding). Fees paid {money(r.feesPaid, currency)}.
        Trades are buys / sells.
      </p>

      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
            <XAxis
              dataKey="at"
              type="number"
              domain={["dataMin", "dataMax"]}
              scale="time"
              tickFormatter={(t: number) =>
                new Date(t).toLocaleDateString("en-GB", { month: "short", year: "2-digit" })
              }
              tick={{ fontSize: 11 }}
            />
            <YAxis
              tick={{ fontSize: 11 }}
              width={60}
              tickFormatter={(v: number) => v.toLocaleString("en-US", { notation: "compact" })}
            />
            <Tooltip
              labelFormatter={(t) => new Date(Number(t)).toLocaleDateString("en-GB")}
              formatter={(v) => money(Number(v), currency)}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="strategy"
              name="Strategy"
              stroke="var(--color-primary)"
              dot={false}
              strokeWidth={2}
            />
            <Line
              type="monotone"
              dataKey="hold"
              name={`Hold ${bench}`}
              stroke="var(--color-muted-foreground)"
              dot={false}
              strokeDasharray="4 3"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {r.trades.length > 0 && (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Side</TableHead>
                <TableHead>Symbol</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-right">P/L</TableHead>
                <TableHead>Reason</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {trades.map((t, i) => (
                <TableRow key={`${t.time}-${i}`}>
                  <TableCell className="whitespace-nowrap">
                    {new Date(t.time).toLocaleDateString("en-GB")}
                  </TableCell>
                  <TableCell className={t.side === "BUY" ? "text-success" : "text-destructive"}>
                    {t.side}
                  </TableCell>
                  <TableCell>{t.symbol}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {t.price.toLocaleString("en-US", { maximumFractionDigits: 4 })}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "text-right tabular-nums",
                      (t.realizedPnl ?? 0) > 0 && "text-success",
                      (t.realizedPnl ?? 0) < 0 && "text-destructive",
                    )}
                  >
                    {t.realizedPnl == null ? "" : t.realizedPnl.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{t.reason}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!showAll && r.trades.length > trades.length && (
            <Button variant="ghost" size="sm" className="mt-2" onClick={onShowAll}>
              Show all {r.trades.length} recent trades
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
