import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Cell, Delta, Figure } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { daysUntilCalendarDate, formatCalendarDate, formatRelative, formatRs } from "@/lib/format";
import { fmt, fmtPrice, signed, toneOf } from "@/components/portfolio/format";
import { ASSET_CLASSES, assetClassOf } from "@/lib/asset-classes";
import apiClient from "@/services/apiClient";
import { dividendService, type DividendItem } from "@/services/dividend-service";
import type {
  DashboardOverviewDto,
  HoldingMoverDto,
  NetWorthOverviewDto,
  PulseItemDto,
} from "@/services/portfolio-service";

const tileHead =
  "text-[10px] font-mono font-semibold uppercase tracking-widest text-muted-foreground";

function SectionHead({
  title,
  note,
  to,
  action,
}: {
  title: string;
  note?: string;
  to?: string;
  action?: string;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 className="font-display text-base font-bold">{title}</h2>
        {note && <span className="text-xs text-muted-foreground">{note}</span>}
      </div>
      {to && action && (
        <Link
          to={to}
          className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground hover:text-foreground"
        >
          {action} →
        </Link>
      )}
    </div>
  );
}

// ── KPI row ────────────────────────────────────────────────────────────────

function Kpi({
  label,
  value,
  delta,
  caption,
  loading,
}: {
  label: string;
  value: string;
  delta?: number | null;
  caption?: string;
  loading: boolean;
}) {
  return (
    <Cell className="rounded-xl border border-border/60 p-5 shadow-sm">
      <div className={tileHead}>{label}</div>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-40" />
      ) : (
        <Figure size="md" className="mt-2 whitespace-nowrap text-2xl sm:text-3xl" value={value} />
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        {delta != null && !loading && <Delta value={delta} />}
        {caption && <span>{caption}</span>}
      </div>
    </Cell>
  );
}

/** Net worth (incl. cash), today's change, unrealised gain on cost, and cash available. */
export function KpiRow({ nw, loading }: { nw: NetWorthOverviewDto | null; loading: boolean }) {
  const cost = nw?.totalCostLkr ?? 0;
  const pnl = nw?.totalProfitLossLkr ?? 0;
  const pnlPct = cost > 0 ? (pnl / cost) * 100 : 0;
  const total = nw?.totalNetWorthLkr ?? 0;
  const cashPct = total > 0 ? ((nw?.totalCashLkr ?? 0) / total) * 100 : 0;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi
        label="Total net worth"
        value={formatRs(total)}
        delta={pnlPct}
        caption={`all time · USDT ${fmt(nw?.totalNetWorthUsdt ?? 0)}`}
        loading={loading}
      />
      <Kpi
        label="Today's change"
        value={`${(nw?.todayProfitLossLkr ?? 0) >= 0 ? "+" : ""}${formatRs(nw?.todayProfitLossLkr ?? 0)}`}
        delta={nw?.todayProfitLossPercent ?? 0}
        caption="across all portfolios"
        loading={loading}
      />
      <Kpi
        label="Unrealised gain"
        value={`${pnl >= 0 ? "+" : ""}${formatRs(pnl)}`}
        delta={pnlPct}
        caption={`on ${formatRs(cost, 0)} invested`}
        loading={loading}
      />
      <Kpi
        label="Cash available"
        value={formatRs(nw?.totalCashLkr ?? 0)}
        caption={`${fmt(cashPct, 1)}% of net worth · ready to deploy`}
        loading={loading}
      />
    </div>
  );
}

// ── Market pulse ───────────────────────────────────────────────────────────

function pulsePrice(p: PulseItemDto) {
  const dp = p.unit === "LKR" ? 2 : p.price >= 1000 ? 1 : 2;
  return p.price.toLocaleString(undefined, {
    minimumFractionDigits: dp,
    maximumFractionDigits: dp,
  });
}

/** One tile per market you hold: ASPI, BTC, gold / silver, USD/LKR (+ other held currencies). */
export function MarketPulse({ items, loading }: { items: PulseItemDto[]; loading: boolean }) {
  return (
    <section className="space-y-3" aria-label="Market pulse">
      <SectionHead
        title="Market pulse"
        note="only the markets you hold are shown"
        to="/portfolios"
        action="Manage markets"
      />
      {loading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Cell className="rounded-xl border border-border/60 p-5 text-sm text-muted-foreground">
          Add a portfolio to see its market here.
        </Cell>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {items.map((p) => (
            <Cell
              key={p.symbol}
              className="rounded-xl border border-border/60 p-4 shadow-sm"
              aria-label={`${p.label} ${pulsePrice(p)}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={cn(tileHead, "truncate")}>{p.label}</span>
                <span
                  title={p.isLive ? "Live" : "Closed / last price"}
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    p.isLive ? "bg-success" : "bg-muted-foreground/50",
                  )}
                />
              </div>
              <div className="mt-2 font-display text-lg font-bold tabular-nums break-words sm:text-xl">
                {pulsePrice(p)}
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                <Delta value={p.changePercent} />
                <span className="text-[10px] text-muted-foreground">
                  {assetClassOf(p.assetClass).label} · {p.unit}
                </span>
              </div>
            </Cell>
          ))}
        </div>
      )}
    </section>
  );
}

// ── Allocation by asset class ──────────────────────────────────────────────

export function AllocationCard({
  nw,
  loading,
}: {
  nw: NetWorthOverviewDto | null;
  loading: boolean;
}) {
  const slices = nw?.allocation ?? [];
  return (
    <Cell className="flex flex-col rounded-xl border border-border/60 p-5 shadow-sm">
      <SectionHead title="Allocation" note="by asset class" />
      {loading ? (
        <div className="mt-5 space-y-3">
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ) : slices.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">
          No portfolios yet.{" "}
          <Link to="/portfolios" className="underline underline-offset-4">
            Create your first one
          </Link>
          .
        </p>
      ) : (
        <>
          <div
            className="mt-4 flex h-3.5 w-full overflow-hidden rounded-sm border border-hairline"
            role="img"
            aria-label={slices.map((s) => `${s.label} ${s.percent.toFixed(1)}%`).join(", ")}
          >
            {slices.map((s) => (
              <div
                key={s.assetClass}
                className={assetClassOf(s.assetClass).swatch}
                style={{ width: `${Math.max(s.percent, 0)}%` }}
                title={`${s.label}: ${s.percent.toFixed(1)}%`}
              />
            ))}
          </div>
          <ul className="mt-4 divide-y divide-hairline/70 border-t border-hairline/70">
            {slices.map((s) => (
              <li key={s.assetClass} className="flex items-center gap-3 py-2.5">
                <span
                  className={cn("size-2 shrink-0 rounded-full", assetClassOf(s.assetClass).swatch)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{s.label}</span>
                  <span className="block text-[10px] text-muted-foreground">
                    {s.portfolioCount} portfolio{s.portfolioCount === 1 ? "" : "s"}
                    {s.cashLkr > 0 && ` · cash ${formatRs(s.cashLkr, 0)}`}
                  </span>
                </span>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {s.percent.toFixed(1)}%
                </span>
                <span className="w-32 text-right font-mono text-xs font-semibold tabular-nums">
                  {formatRs(s.valueLkr, 0)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Cell>
  );
}

// ── Portfolios grouped by asset class ──────────────────────────────────────

export function PortfoliosByClass({
  nw,
  loading,
}: {
  nw: NetWorthOverviewDto | null;
  loading: boolean;
}) {
  const portfolios = nw?.portfolios ?? [];
  const groups = ASSET_CLASSES.map((c) => ({
    cls: c,
    items: portfolios.filter((p) => p.type === c.type),
  })).filter((g) => g.items.length > 0);

  return (
    <Cell className="rounded-xl border border-border/60 p-5 shadow-sm">
      <SectionHead
        title="Portfolios"
        note="grouped by asset class"
        to="/portfolios"
        action="Manage"
      />
      {loading ? (
        <div className="mt-4 space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : groups.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No portfolios yet.</p>
      ) : (
        <div className="mt-3 space-y-4">
          {groups.map(({ cls, items }) => (
            <div key={cls.key}>
              <div className={cn(tileHead, "mb-1 flex items-center gap-2")}>
                <span className={cn("size-1.5 rounded-full", cls.swatch)} />
                {cls.label}
              </div>
              <ul className="divide-y divide-hairline/70">
                {items.map((p) => (
                  <li key={p.id}>
                    <Link
                      to="/portfolios"
                      search={{ id: p.id }}
                      className="flex items-center gap-3 py-2 hover:bg-muted/30"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{p.name}</span>
                        <span className="block text-[10px] text-muted-foreground">
                          {p.holdingCount} {p.holdingCount === 1 ? "holding" : "holdings"} ·{" "}
                          {p.baseCurrency}
                          {p.cashBalance > 0 && ` · cash ${fmt(p.cashBalance, 0)}`}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className="block font-mono text-xs font-semibold tabular-nums">
                          {formatRs(p.totalValueLkr, 0)}
                        </span>
                        <span
                          className={cn(
                            "block font-mono text-[10px] tabular-nums",
                            toneOf(p.todayProfitLossLkr),
                          )}
                        >
                          today {signed(p.todayProfitLossPercent)}%
                        </span>
                      </span>
                      <span className="w-16 text-right">
                        <Delta value={p.totalProfitLossPercent} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Cell>
  );
}

// ── Movers in your holdings ────────────────────────────────────────────────

function moverLink(m: HoldingMoverDto) {
  if (m.assetClass === "stocks")
    return { to: "/desk", search: { market: "cse", symbol: m.symbol } } as const;
  if (m.assetClass === "crypto")
    return {
      to: "/desk",
      search: {
        market: "crypto",
        symbol: m.symbol.toUpperCase().endsWith("USDT") ? m.symbol : undefined,
      },
    } as const;
  return { to: "/portfolios", search: { id: m.portfolioId } } as const;
}

export function HoldingMovers({
  movers,
  loading,
}: {
  movers: HoldingMoverDto[];
  loading: boolean;
}) {
  return (
    <Cell className="rounded-xl border border-border/60 p-5 shadow-sm">
      <SectionHead title="Movers in your holdings" note="today · across every portfolio" />
      {loading ? (
        <div className="mt-4 space-y-3">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-3/4" />
        </div>
      ) : movers.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Nothing you hold has moved yet today.</p>
      ) : (
        <ul className="mt-3 divide-y divide-hairline/70">
          {movers.map((m) => (
            <li key={`${m.portfolioId}-${m.symbol}`}>
              <Link {...moverLink(m)} className="flex items-center gap-3 py-2 hover:bg-muted/30">
                <span
                  className={cn("size-2 shrink-0 rounded-full", assetClassOf(m.assetClass).swatch)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    <span className="font-mono">{m.symbol.replace(/\.N0000$/, "")}</span>
                    {m.name && <span className="text-muted-foreground"> · {m.name}</span>}
                  </span>
                  <span className="block text-[10px] text-muted-foreground">
                    {assetClassOf(m.assetClass).label} · {m.portfolioName} ·{" "}
                    {fmtPrice(m.price, m.currency)}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block font-mono text-xs font-semibold tabular-nums">
                    {formatRs(m.valueLkr, 0)}
                  </span>
                  <span
                    className={cn(
                      "block font-mono text-[10px] tabular-nums",
                      toneOf(m.dayProfitLossLkr),
                    )}
                  >
                    {signed(m.dayProfitLossLkr, 0)}
                  </span>
                </span>
                <span className="w-16 text-right">
                  <Delta value={m.dayChangePercent} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Cell>
  );
}

// ── Alerts & upcoming ──────────────────────────────────────────────────────

interface ApiAlert {
  id: number;
  symbol: string;
  label: string;
  assetType: string;
  targetPrice: number;
  currentPrice: number | null;
  isAbove: boolean;
  isActive: boolean;
  lastTriggeredAt: string | null;
}

const ASSET_TYPE_LABEL: Record<string, string> = {
  Stock: "Stocks",
  Index: "Index",
  Crypto: "Crypto",
  Fx: "Forex",
  Commodity: "Gold & Silver",
};

/**
 * Recently triggered and closest-to-trigger price alerts, plus dividends coming up on the CSE stocks
 * you hold (record date within the next weeks).
 */
export function AlertsAndUpcoming({
  overview,
  loading,
}: {
  overview: DashboardOverviewDto | null;
  loading: boolean;
}) {
  const [alerts, setAlerts] = useState<ApiAlert[] | null>(null);
  const [dividends, setDividends] = useState<DividendItem[]>([]);
  const held = overview?.heldStockSymbols;

  useEffect(() => {
    let cancelled = false;
    apiClient
      .get<ApiAlert[]>("/alerts")
      .then((r) => !cancelled && setAlerts(r.data))
      .catch(() => !cancelled && setAlerts([]));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!held || held.length === 0) return;
    let cancelled = false;
    const set = new Set(held.map((s) => s.toUpperCase()));
    dividendService
      .getUpcoming(60)
      .then((d) => {
        if (!cancelled) setDividends(d.filter((x) => set.has(x.fullSymbol.toUpperCase())));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [held]);

  const triggered = (alerts ?? [])
    .filter((a) => a.lastTriggeredAt)
    .sort((a, b) => (b.lastTriggeredAt ?? "").localeCompare(a.lastTriggeredAt ?? ""))
    .slice(0, 3);
  const distance = (a: ApiAlert) =>
    a.currentPrice && a.currentPrice > 0
      ? Math.abs((a.targetPrice - a.currentPrice) / a.currentPrice) * 100
      : Number.POSITIVE_INFINITY;
  const watching = (alerts ?? [])
    .filter((a) => a.isActive && !triggered.includes(a))
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, 4);

  const rows: {
    key: string;
    title: string;
    sub: string;
    badge: string;
    badgeTone: string;
    right: string;
  }[] = [
    ...triggered.map((a) => ({
      key: `t${a.id}`,
      title: `${a.label} ${a.isAbove ? "crossed above" : "fell below"} ${fmt(a.targetPrice)}`,
      sub: `Price alert · ${ASSET_TYPE_LABEL[a.assetType] ?? a.assetType}`,
      badge: "Triggered",
      badgeTone: "bg-primary/10 text-primary",
      right: formatRelative(a.lastTriggeredAt!),
    })),
    ...dividends.slice(0, 3).map((d) => {
      const days = daysUntilCalendarDate(d.recordDate);
      return {
        key: `d${d.id}`,
        title: `${d.symbol} dividend`,
        sub: `Stocks · Rs ${fmt(d.votingDivPerShare)} per share · record ${formatCalendarDate(d.recordDate)}`,
        badge: "Dividend",
        badgeTone: "bg-success/10 text-success",
        right: days == null ? "" : days <= 0 ? "today" : `in ${days} day${days === 1 ? "" : "s"}`,
      };
    }),
    ...watching.map((a) => ({
      key: `w${a.id}`,
      title: `${a.label} ${a.isAbove ? "above" : "below"} ${fmt(a.targetPrice)}`,
      sub: `Price alert · ${ASSET_TYPE_LABEL[a.assetType] ?? a.assetType}`,
      badge: "Watching",
      badgeTone: "bg-muted text-muted-foreground",
      right: Number.isFinite(distance(a)) ? `${fmt(distance(a), 1)}% away` : "",
    })),
  ];

  return (
    <Cell className="rounded-xl border border-border/60 p-5 shadow-sm">
      <SectionHead title="Alerts & upcoming" to="/alerts" action="All alerts" />
      {loading || alerts == null ? (
        <div className="mt-4 space-y-3">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : rows.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          No alerts or upcoming dividends.{" "}
          <Link to="/alerts" className="underline underline-offset-4">
            Set a price alert
          </Link>
          .
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-hairline/70">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center gap-3 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{r.title}</span>
                <span className="block truncate text-[10px] text-muted-foreground">{r.sub}</span>
              </span>
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider",
                  r.badgeTone,
                )}
              >
                {r.badge}
              </span>
              <span className="w-20 text-right text-[10px] text-muted-foreground">{r.right}</span>
            </li>
          ))}
        </ul>
      )}
    </Cell>
  );
}
