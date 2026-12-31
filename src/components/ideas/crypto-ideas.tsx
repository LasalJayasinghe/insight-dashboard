import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import {
  cryptoRecommendationsService,
  type CryptoPick,
  type CryptoPickStatus,
  type CryptoScoreLine,
} from "@/services/recommendations-service";

/** Enough digits for small coins (e.g. 0.00001234) without cluttering big ones. */
const price = (v: number | null | undefined) => {
  if (v == null) return "—";
  const digits = v >= 1000 ? 2 : v >= 1 ? 4 : v >= 0.01 ? 6 : 10;
  return v.toLocaleString("en-US", { minimumFractionDigits: v >= 1000 ? 2 : 0, maximumFractionDigits: digits });
};

const pct = (v: number | null | undefined) =>
  v == null ? "—" : `${v > 0 ? "+" : ""}${v.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;

const usd = (v: number) =>
  v >= 1_000_000_000
    ? `$${(v / 1_000_000_000).toFixed(1)}B`
    : v >= 1_000_000
      ? `$${(v / 1_000_000).toFixed(1)}M`
      : `$${Math.round(v).toLocaleString("en-US")}`;

const tone = (v: number | null | undefined) =>
  v == null ? "" : v > 0 ? "text-success" : v < 0 ? "text-destructive" : "";

const date = (d: string | null) =>
  d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "—";

const STATUS_LABEL: Record<CryptoPickStatus, string> = {
  Waiting: "Waiting for buy price",
  Entered: "Bought on paper",
  HitTarget: "Target reached",
  HitStop: "Stopped out",
  Expired: "Closed at time limit",
  Missed: "Buy price not reached",
};

function CoinLink({ pick }: { pick: CryptoPick }) {
  return (
    <Link to="/desk" search={{ market: "crypto", symbol: pick.symbol }} className="font-medium hover:underline">
      {pick.baseAsset}
    </Link>
  );
}

function Reasons({ pick, max = 3 }: { pick: CryptoPick; max?: number }) {
  const shown = pick.reasons.filter((r) => r.code !== "position-size").slice(0, max);
  const size = pick.reasons.find((r) => r.code === "position-size");
  return (
    <ul className="text-xs text-muted-foreground space-y-0.5">
      {shown.map((r) => (
        <li key={r.code}>{r.text}</li>
      ))}
      {size && <li className="italic">{size.text}</li>}
    </ul>
  );
}

function Loading() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <Card className="p-8 text-center text-sm text-muted-foreground">{children}</Card>;
}

function ErrorCard({ error }: { error: unknown }) {
  return (
    <Card className="p-6 text-sm text-destructive">
      {apiErrorMessage(error, "Couldn't load crypto recommendations.")}
    </Card>
  );
}

/** Crypto picks for every liquid Binance coin: open ideas, scoreboard against Bitcoin, and past picks. */
export function CryptoIdeas() {
  const settings = useQuery({
    queryKey: ["crypto-recommendations", "settings"],
    queryFn: cryptoRecommendationsService.settings,
  });
  const s = settings.data;
  const costs = s ? s.feePercentPerSide + s.slippagePercentPerSide : null;

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-muted-foreground max-w-3xl">
          Trade ideas for every coin on Binance that trades enough, not just Bitcoin, made once a day after the
          daily candle closes (5:30 AM in Sri Lanka). Every pick is saved and graded later after fees, and only
          counts as good if it beat simply holding Bitcoin. Nothing is bought or sold. A decision aid from past
          data, not financial advice.
        </p>
        {s && (
          <p className="text-xs text-muted-foreground mt-2">
            Rules {s.ruleVersion}: coins quoted in {s.quoteAsset} trading at least {usd(s.minMedianQuoteVolume)} a day
            with {s.minHistoryDays}+ days of history · up to {s.maxPicksPerDay} new picks a day, {s.maxOpenPicks} open
            at most · stops at most {s.maxStopPercent}% · targets give at least {s.minNetGainPercent}% after{" "}
            {costs?.toLocaleString("en-US", { maximumFractionDigits: 2 })}% costs on each side · buy within{" "}
            {s.buyWithinDays} days, hold up to {s.maxHoldDays} days.
          </p>
        )}
      </div>

      <Tabs defaultValue="ideas">
        <TabsList>
          <TabsTrigger value="ideas">Buy ideas</TabsTrigger>
          <TabsTrigger value="scoreboard">Scoreboard</TabsTrigger>
          <TabsTrigger value="past">Past picks</TabsTrigger>
        </TabsList>
        <TabsContent value="ideas" className="mt-4">
          <OpenPicks />
        </TabsContent>
        <TabsContent value="scoreboard" className="mt-4">
          <ScoreboardView />
        </TabsContent>
        <TabsContent value="past" className="mt-4">
          <PastPicks />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function OpenPicks() {
  const q = useQuery({
    queryKey: ["crypto-recommendations", "open"],
    queryFn: () => cryptoRecommendationsService.picks("open"),
    refetchInterval: 60_000,
  });
  if (q.isLoading) return <Loading />;
  if (q.isError) return <ErrorCard error={q.error} />;
  const picks = q.data ?? [];
  if (picks.length === 0)
    return <Empty>No open crypto picks yet. New ones are made once a day, after 00:10 UTC.</Empty>;

  return (
    <Card className="p-0 overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <span className="font-medium">Crypto trades</span>
          <Badge variant="secondary">{picks.length}</Badge>
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">
          Days to a few weeks. Bought on paper when the price reaches the buy price; live prices from Binance.
        </p>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Coin</TableHead>
              <TableHead className="text-right">Now</TableHead>
              <TableHead className="text-right">Buy at</TableHead>
              <TableHead className="text-right">Sell at (target)</TableHead>
              <TableHead className="text-right">Stop-loss</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Why</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {picks.map((p) => (
              <TableRow key={p.id} className="align-top">
                <TableCell>
                  <CoinLink pick={p} />
                  <p className="text-xs text-muted-foreground">
                    {p.confidence} confidence · score {p.score}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Picked {date(p.candleDate)} · {usd(p.medianQuoteVolume)}/day traded
                  </p>
                </TableCell>
                <TableCell className="text-right tabular-nums">{price(p.lastPrice ?? p.priceAtCreate)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {price(p.buyPrice)}
                  {p.status === "Waiting" && <p className="text-xs text-muted-foreground">by {date(p.buyBy)}</p>}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {price(p.targetPrice)}
                  <p className={cn("text-xs", tone(p.netGainAtTargetPercent))}>
                    {pct(p.netGainAtTargetPercent)} profit after fees
                  </p>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {price(p.stopLoss)}
                  <p className={cn("text-xs", tone(p.netLossAtStopPercent))}>
                    {pct(p.netLossAtStopPercent)} after fees
                  </p>
                </TableCell>
                <TableCell>
                  <span className="text-sm">{STATUS_LABEL[p.status]}</span>
                  {p.status === "Entered" && (
                    <p className={cn("text-xs tabular-nums", tone(p.unrealisedPercent))}>
                      {pct(p.unrealisedPercent)} so far after fees
                    </p>
                  )}
                </TableCell>
                <TableCell className="min-w-64">
                  <Reasons pick={p} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}

function ScoreTable({
  title,
  note,
  lines,
  label,
}: {
  title: string;
  note?: string;
  lines: CryptoScoreLine[];
  label: string;
}) {
  return (
    <Card className="p-0 overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <span className="font-medium">{title}</span>
        {note && <p className="text-xs text-muted-foreground mt-0.5">{note}</p>}
      </div>
      {lines.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">Nothing graded yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{label}</TableHead>
                <TableHead className="text-right">Graded</TableHead>
                <TableHead className="text-right">Profitable</TableHead>
                <TableHead className="text-right">Beat Bitcoin</TableHead>
                <TableHead className="text-right">Average return</TableHead>
                <TableHead className="text-right">Bitcoin same days</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((l) => (
                <TableRow key={l.group}>
                  <TableCell className="font-medium">{l.group}</TableCell>
                  <TableCell className="text-right tabular-nums">{l.closed}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {l.profitable} ({l.closed ? Math.round((l.profitable / l.closed) * 100) : 0}%)
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {l.beatBtc} ({l.closed ? Math.round((l.beatBtc / l.closed) * 100) : 0}%)
                  </TableCell>
                  <TableCell className={cn("text-right tabular-nums", tone(l.avgNetReturnPercent))}>
                    {pct(l.avgNetReturnPercent)}
                  </TableCell>
                  <TableCell className={cn("text-right tabular-nums", tone(l.avgBtcReturnPercent))}>
                    {pct(l.avgBtcReturnPercent)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}

function ScoreboardView() {
  const q = useQuery({
    queryKey: ["crypto-recommendations", "scoreboard"],
    queryFn: cryptoRecommendationsService.scoreboard,
  });
  if (q.isLoading) return <Loading />;
  if (q.isError) return <ErrorCard error={q.error} />;
  const s = q.data!;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Open picks", value: s.openPicks },
          { label: "Waiting for buy price", value: s.waitingPicks },
          { label: "Bought on paper", value: s.enteredPicks },
          { label: "Buy price never reached", value: s.missed },
        ].map((t) => (
          <Card key={t.label} className="p-4">
            <p className="text-xs text-muted-foreground">{t.label}</p>
            <p className="text-2xl font-semibold tabular-nums">{t.value}</p>
          </Card>
        ))}
      </div>
      <ScoreTable
        title="Closed picks"
        note="Returns after Binance fees and slippage on each side. A pick is good only if it beat holding Bitcoin over the same days."
        lines={[...s.overall, ...s.byResult]}
        label="Picks"
      />
      <ScoreTable title="By confidence" lines={s.byConfidence} label="Confidence" />
      <ScoreTable
        title="By signal"
        note="Which reasons behind the picks have actually worked."
        lines={s.bySignal}
        label="Signal"
      />
    </div>
  );
}

function PastPicks() {
  const q = useQuery({
    queryKey: ["crypto-recommendations", "closed"],
    queryFn: () => cryptoRecommendationsService.picks("closed"),
  });
  if (q.isLoading) return <Loading />;
  if (q.isError) return <ErrorCard error={q.error} />;
  const rows = q.data ?? [];
  if (rows.length === 0) return <Empty>No closed crypto picks yet.</Empty>;

  return (
    <Card className="p-0 overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Coin</TableHead>
              <TableHead>Result</TableHead>
              <TableHead className="text-right">Bought</TableHead>
              <TableHead className="text-right">Sold</TableHead>
              <TableHead className="text-right">After fees</TableHead>
              <TableHead className="text-right">Bitcoin</TableHead>
              <TableHead>Beat Bitcoin</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <CoinLink pick={p} />
                  <p className="text-xs text-muted-foreground">Picked {date(p.candleDate)}</p>
                </TableCell>
                <TableCell className="text-sm">
                  {STATUS_LABEL[p.status]}
                  {p.closedOn && <p className="text-xs text-muted-foreground">{date(p.closedOn)}</p>}
                </TableCell>
                <TableCell className="text-right tabular-nums">{price(p.entryPrice)}</TableCell>
                <TableCell className="text-right tabular-nums">{price(p.exitPrice)}</TableCell>
                <TableCell className={cn("text-right tabular-nums", tone(p.netReturnPercent))}>
                  {pct(p.netReturnPercent)}
                </TableCell>
                <TableCell className={cn("text-right tabular-nums", tone(p.btcReturnPercent))}>
                  {pct(p.btcReturnPercent)}
                </TableCell>
                <TableCell>
                  {p.beatBtc == null ? (
                    <span className="text-xs text-muted-foreground">—</span>
                  ) : p.beatBtc ? (
                    <Badge className="bg-success/15 text-success hover:bg-success/15">Yes</Badge>
                  ) : (
                    <Badge variant="secondary">No</Badge>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}
