import { createFileRoute, redirect, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { isAuthenticated } from "@/lib/auth";
import { Masthead } from "@/components/ui/panel";
import { portfolioService, type DashboardOverviewDto } from "@/services/portfolio-service";
import { MarketNewsFeed } from "@/components/dashboard/market-news-feed";
import { NetWorthChart } from "@/components/dashboard/net-worth-chart";
import { WorldMarkets } from "@/components/dashboard/world-markets";
import {
  AlertsAndUpcoming,
  AllocationCard,
  HoldingMovers,
  KpiRow,
  MarketPulse,
  PortfoliosByClass,
} from "@/components/dashboard/asset-overview";

export const Route = createFileRoute("/dashboard")({
  beforeLoad: () => {
    if (typeof window !== "undefined" && !isAuthenticated()) {
      throw redirect({ to: "/login" });
    }
  },
  head: () => ({
    meta: [
      { title: "Overview — AlertMe" },
      {
        name: "description",
        content:
          "Net worth across stocks, crypto, gold & silver and forex: allocation, market pulse, movers in your holdings, alerts and news.",
      },
      { property: "og:title", content: "Overview — AlertMe" },
      {
        property: "og:description",
        content: "Every asset you own on one page.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

/** The server prices everything from caches; once a minute keeps crypto / FX moves visible. */
const REFRESH_MS = 60_000;

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
};

/** News tab that matches what you hold: CSE if you hold stocks, crypto if only crypto, else all. */
function newsCategoryFor(overview: DashboardOverviewDto | null) {
  const classes = new Set(overview?.netWorth.allocation.map((a) => a.assetClass) ?? []);
  if (classes.size === 1 && classes.has("stocks")) return "CSE_STOCKS";
  if (classes.size === 1 && classes.has("crypto")) return "GLOBAL_CRYPTO";
  return "ALL";
}

/**
 * Asset-agnostic overview (Figma "Dashboard — Overview (all assets)"): KPIs, the market pulse for the
 * markets you hold, net worth over time + allocation by asset class, portfolios grouped by class, movers
 * across every holding, then alerts / upcoming dividends and news. CSE-wide panels (indices, gainers /
 * losers, most active) live on the Stocks page.
 */
function DashboardPage() {
  const firstName = typeof window !== "undefined" ? localStorage.getItem("firstName") : "";
  const [overview, setOverview] = useState<DashboardOverviewDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      const data = await portfolioService.getDashboard().catch(() => null);
      if (!mounted) return;
      if (data) setOverview(data);
      setIsLoading(false);
    };
    void load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, REFRESH_MS);
    return () => {
      mounted = false;
      clearInterval(t);
    };
  }, []);

  const nw = overview?.netWorth ?? null;
  const portfolioCount = nw?.portfolios.length ?? 0;

  const dateLine = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <AppShell>
      <div className="mx-auto max-w-[1500px] space-y-6">
        <Masthead
          eyebrow={`${dateLine} · ${portfolioCount} portfolios · ${overview?.holdingCount ?? 0} holdings · ${overview?.assetClassCount ?? 0} asset classes`}
          title={`${greeting()}, ${firstName || "Trader"}`}
          actions={
            <div className="flex flex-wrap gap-2">
              <Link
                to="/portfolios"
                className="border border-border bg-card px-4 py-2.5 font-mono text-[11px] tracking-widest uppercase transition-colors hover:bg-muted"
              >
                + New portfolio
              </Link>
              <Link
                to="/portfolios"
                className="border border-primary bg-primary px-4 py-2.5 font-mono text-[11px] tracking-widest text-primary-foreground uppercase transition-opacity hover:opacity-85"
              >
                + Add transaction
              </Link>
            </div>
          }
        />

        <KpiRow nw={nw} loading={isLoading} />

        <MarketPulse items={overview?.pulse ?? []} loading={isLoading} />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.7fr_1fr]">
          <NetWorthChart />
          <AllocationCard nw={nw} loading={isLoading} />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <PortfoliosByClass nw={nw} loading={isLoading} />
          <HoldingMovers movers={overview?.movers ?? []} loading={isLoading} />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <AlertsAndUpcoming overview={overview} loading={isLoading} />
          <MarketNewsFeed
            key={newsCategoryFor(overview)}
            defaultCategory={newsCategoryFor(overview)}
            title="News for your assets"
            maxHeight="h-[470px]"
          />
        </div>

        {/* Pre-CSE-open glance at the US, Asia, commodities and risk gauges. */}
        <WorldMarkets />
      </div>
    </AppShell>
  );
}
