import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DeskBoardRow, DeskMarket } from "@/services/desk-service";
import { dividendService, type DividendItem } from "@/services/dividend-service";
import type { StockTicker } from "@/services/stock-service";
import {
  cryptoService,
  type AiSummary,
  type CandleBar,
  type ScannerResult,
  type StrategySnapshot,
  type WhaleTrade,
} from "@/services/crypto-service";
import { StockChart } from "@/components/stocks/stock-chart";
import { StockTechnicalSummary } from "@/components/stocks/stock-technical-summary";
import { StockFundamentalsPanel } from "@/components/stocks/stock-fundamentals";
import { StockDividendPanel } from "@/components/stocks/stock-dividend-panel";
import { CryptoChart } from "@/components/crypto/crypto-chart";
import { StrategyPanel } from "@/components/crypto/strategy-panel";
import { AiSummaryPanel } from "@/components/crypto/ai-summary-panel";
import { WhaleActivity } from "@/components/crypto/whale-activity";
import { MarketScanner } from "@/components/crypto/market-scanner";
import { UpcomingDividends } from "@/components/stocks/upcoming-dividends";
import { MarketNewsFeed } from "@/components/dashboard/market-news-feed";

const shortCode = (s: string) => s.replace(/\.N0000$/, "");

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
      {children}
    </h2>
  );
}

/**
 * Full research view of the selected CSE stock: price history chart, technical summary,
 * fundamentals, dividend history and its news. This used to be the Stocks page's detail view.
 */
export function CseResearch({ row }: { row: DeskBoardRow }) {
  const stock: StockTicker = {
    symbol: row.symbol,
    name: row.name,
    price: row.price,
    previousClose: row.previousClose,
    high: row.high,
    low: row.low,
    percentageChange: row.changePercent,
    change: row.change,
  };

  return (
    <section aria-label={`${shortCode(row.symbol)} research`} className="space-y-4">
      <SectionTitle>
        {shortCode(row.symbol)} · chart & research
      </SectionTitle>
      <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_300px]">
        <StockChart key={row.symbol} stock={stock} />
        <StockTechnicalSummary key={`ta-${row.symbol}`} stock={stock} />
      </div>
      <StockFundamentalsPanel symbol={row.symbol} />
      <StockDividendPanel symbol={row.symbol} />
      <MarketNewsFeed
        key={`news-${row.symbol}`}
        symbolFilter={row.symbol}
        title={`${shortCode(row.symbol)} news`}
        maxHeight="h-[420px]"
      />
    </section>
  );
}

const INTERVALS = ["1m", "5m", "15m", "1h", "4h", "1d"] as const;
type Interval = (typeof INTERVALS)[number];

/** The live stream pushes closed 5-minute candles, so they only belong on the 5m chart. */
const LIVE_INTERVAL: Interval = "5m";

/**
 * Full research view of the selected crypto pair: candle chart, EMA/RSI strategy signal,
 * AI summary and whale trades. This used to be the Crypto Market page. Picking another pair
 * in any panel selects it across the whole Markets page.
 */
export function CryptoResearch({
  symbol,
  liveCandle,
  onSelect,
}: {
  symbol: string;
  liveCandle: (CandleBar & { symbol: string }) | null;
  onSelect: (symbol: string) => void;
}) {
  const [interval, setInterval_] = useState<Interval>(LIVE_INTERVAL);
  const [candles, setCandles] = useState<CandleBar[]>([]);
  const [candlesLoading, setCandlesLoading] = useState(true);
  const [strategy, setStrategy] = useState<StrategySnapshot | null>(null);
  const [stratLoading, setStratLoading] = useState(true);
  const [ai, setAi] = useState<AiSummary | null>(null);
  const [aiLoading, setAiLoading] = useState(true);
  const [whales, setWhales] = useState<WhaleTrade[]>([]);
  const [whaleLoading, setWhaleLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setCandlesLoading(true);
    cryptoService
      .getCandles(symbol, interval, 300)
      .then((c) => !cancelled && setCandles(c))
      .catch(() => undefined)
      .finally(() => !cancelled && setCandlesLoading(false));
    return () => {
      cancelled = true;
    };
  }, [symbol, interval]);

  const loadStrategy = useCallback(async () => {
    try {
      setStrategy(await cryptoService.getStrategy(symbol));
    } catch {
      setStrategy(null);
    } finally {
      setStratLoading(false);
    }
  }, [symbol]);

  const loadAi = useCallback(async () => {
    try {
      setAi(await cryptoService.getAiSummary(symbol));
    } catch {
      setAi(null);
    } finally {
      setAiLoading(false);
    }
  }, [symbol]);

  const loadWhales = useCallback(async () => {
    try {
      setWhales(await cryptoService.getWhales(symbol));
    } catch {
      setWhales([]);
    } finally {
      setWhaleLoading(false);
    }
  }, [symbol]);

  // Each panel refreshes on its own clock, always for the pair that is selected now.
  useEffect(() => {
    setStratLoading(true);
    void loadStrategy();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void loadStrategy();
    }, 30_000);
    return () => clearInterval(t);
  }, [loadStrategy]);

  useEffect(() => {
    setAiLoading(true);
    void loadAi();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void loadAi();
    }, 120_000);
    return () => clearInterval(t);
  }, [loadAi]);

  useEffect(() => {
    setWhaleLoading(true);
    void loadWhales();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void loadWhales();
    }, 15_000);
    return () => clearInterval(t);
  }, [loadWhales]);

  const live =
    liveCandle && liveCandle.symbol === symbol && interval === LIVE_INTERVAL ? liveCandle : null;
  const base = symbol.replace(/USDT$/, "");

  return (
    <section aria-label={`${base} research`} className="space-y-4">
      <SectionTitle>{base}/USDT · chart & signals</SectionTitle>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
          <div className="flex flex-wrap gap-1">
            {INTERVALS.map((iv) => (
              <button
                key={iv}
                type="button"
                onClick={() => setInterval_(iv)}
                aria-pressed={interval === iv}
                className={cn(
                  "rounded px-2.5 py-1 font-mono text-xs font-semibold transition-colors cursor-pointer",
                  interval === iv
                    ? "border border-primary/40 bg-primary/15 text-primary"
                    : "border border-border bg-muted/40 text-muted-foreground hover:text-foreground",
                )}
              >
                {iv}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-muted-foreground sm:ml-auto">
            {[
              ["EMA 9", "#ffd740"],
              ["EMA 21", "#40c4ff"],
              ["RSI 14", "#ea80fc"],
              ["Vol", "rgba(68,138,255,0.5)"],
            ].map(([label, color]) => (
              <span key={label} className="flex items-center gap-1">
                <span className="inline-block h-0.5 w-4 rounded" style={{ background: color }} />
                {label}
              </span>
            ))}
          </div>
        </div>
        <div className="relative p-3">
          {candlesLoading && (
            <div className="absolute inset-0 z-10 flex items-center justify-center rounded-b-xl bg-card/70 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Loading chart…
              </div>
            </div>
          )}
          <CryptoChart key={`${symbol}-${interval}`} candles={candles} newCandle={live} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <StrategyPanel
          snapshot={strategy}
          loading={stratLoading}
          symbol={symbol}
          onSymbolChange={onSelect}
        />
        <AiSummaryPanel data={ai} loading={aiLoading} symbol={symbol} onSymbolChange={onSelect} />
      </div>

      <WhaleActivity
        trades={whales}
        loading={whaleLoading}
        symbol={symbol}
        onSymbolChange={onSelect}
        onRefresh={() => void loadWhales()}
      />
    </section>
  );
}

/**
 * Market-wide panels under the desk. CSE: upcoming dividends across the exchange and CSE news.
 * Crypto: the EMA/RSI signal scanner across tracked pairs and crypto news.
 */
export function MarketExtras({
  market,
  onSelect,
}: {
  market: DeskMarket;
  onSelect: (symbol: string) => void;
}) {
  return market === "cse" ? <CseExtras onSelect={onSelect} /> : <CryptoExtras />;
}

function CseExtras({ onSelect }: { onSelect: (symbol: string) => void }) {
  const [items, setItems] = useState<DividendItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    dividendService
      .getUpcoming(20)
      .then((d) => !cancelled && setItems(d))
      .catch(() => undefined)
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <UpcomingDividends items={items} loading={loading} onSelectStock={onSelect} />
      <MarketNewsFeed defaultCategory="CSE_STOCKS" title="CSE market news" maxHeight="h-[480px]" />
    </div>
  );
}

function CryptoExtras() {
  const [results, setResults] = useState<ScannerResult[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setResults(await cryptoService.getScanner());
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 60_000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <MarketScanner results={results} loading={loading} onRefresh={() => void load()} />
      <MarketNewsFeed
        defaultCategory="GLOBAL_CRYPTO"
        title="Crypto market news"
        maxHeight="h-[480px]"
      />
    </div>
  );
}
