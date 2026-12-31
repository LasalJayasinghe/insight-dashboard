import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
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
import { isAuthenticated } from "@/lib/auth";
import { apiErrorMessage } from "@/lib/api-error";
import { cn } from "@/lib/utils";
import { CryptoIdeas } from "@/components/ideas/crypto-ideas";
import {
  recommendationsService,
  type Pick,
  type PickStatus,
  type ScoreLine,
  type Verdict,
} from "@/services/recommendations-service";

export const Route = createFileRoute("/ideas")({
  beforeLoad: () => {
    if (typeof window !== "undefined" && !isAuthenticated()) {
      throw redirect({ to: "/login" });
    }
  },
  head: () => ({
    meta: [
      { title: "Ideas — AlertMe Trading" },
      {
        name: "description",
        content:
          "CSE and crypto buy ideas with buy price, target and stop-loss, long-term dividend holds and reviews of your holdings, graded after fees.",
      },
    ],
  }),
  component: IdeasPage,
});

const price = (v: number | null | undefined) =>
  v == null ? "—" : v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const pct = (v: number | null | undefined, signed = true) =>
  v == null
    ? "—"
    : `${signed && v > 0 ? "+" : ""}${v.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;

const tone = (v: number | null | undefined) =>
  v == null ? "" : v > 0 ? "text-success" : v < 0 ? "text-destructive" : "";

const date = (d: string | null) =>
  d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—";

const STATUS_LABEL: Record<PickStatus, string> = {
  Waiting: "Waiting for buy price",
  Entered: "Bought on paper",
  HitTarget: "Target reached",
  HitStop: "Stopped out",
  Expired: "Closed at time limit",
  Missed: "Buy price not reached",
  Reviewed: "Graded",
};

const VERDICT_STYLE: Record<Verdict, string> = {
  Add: "bg-success/15 text-success",
  Hold: "bg-muted text-foreground",
  Trim: "bg-warning/15 text-warning",
  Sell: "bg-destructive/15 text-destructive",
};

function StockLink({ symbol }: { symbol: string }) {
  return (
    <Link to="/desk" search={{ market: "cse", symbol }} className="font-medium hover:underline">
      {symbol.split(".")[0]}
    </Link>
  );
}

function Reasons({ pick, max = 3 }: { pick: Pick; max?: number }) {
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
  return <Card className="p-6 text-sm text-destructive">{apiErrorMessage(error, "Couldn't load recommendations.")}</Card>;
}

function IdeasPage() {
  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Ideas</h1>
        <Tabs defaultValue="cse">
          <TabsList>
            <TabsTrigger value="cse">CSE stocks</TabsTrigger>
            <TabsTrigger value="crypto">Crypto</TabsTrigger>
          </TabsList>
          <TabsContent value="cse" className="mt-4">
            <CseIdeas />
          </TabsContent>
          <TabsContent value="crypto" className="mt-4">
            <CryptoIdeas />
          </TabsContent>
        </Tabs>
      </div>
    </AppShell>
  );
}

function CseIdeas() {
  const settings = useQuery({ queryKey: ["recommendations", "settings"], queryFn: recommendationsService.settings });
  const s = settings.data;

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-muted-foreground max-w-3xl">
          CSE picks made after each close from stored prices, company reports and dividends. Every pick is
          saved and graded later, after the 1.12% fee on each side, and only counts as good if it beat the
          ASPI. Nothing is bought or sold. A decision aid from past data, not financial advice.
        </p>
        {s && (
          <p className="text-xs text-muted-foreground mt-2">
            Rules {s.ruleVersion}: up to {s.maxTradePicksPerDay} trades and {s.maxLongTermPicksPerDay} long-term
            holds a day · long-term holds need a dividend yield of at least {s.minDividendYieldPercent}% and{" "}
            {s.minDividendYears} years of dividends · stops at most {s.maxStopTradePercent}% (trades) and{" "}
            {s.maxStopHoldPercent}% (holds) · targets give at least {s.minNetGainPercent}% after fees.
          </p>
        )}
      </div>

      <Tabs defaultValue="ideas">
        <TabsList>
          <TabsTrigger value="ideas">Buy ideas</TabsTrigger>
          <TabsTrigger value="holdings">Your holdings</TabsTrigger>
          <TabsTrigger value="scoreboard">Scoreboard</TabsTrigger>
          <TabsTrigger value="past">Past picks</TabsTrigger>
        </TabsList>
        <TabsContent value="ideas" className="mt-4">
          <OpenPicks />
        </TabsContent>
        <TabsContent value="holdings" className="mt-4">
          <HoldingReviews />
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
  const q = useQuery({ queryKey: ["recommendations", "open"], queryFn: () => recommendationsService.picks("open") });
  if (q.isLoading) return <Loading />;
  if (q.isError) return <ErrorCard error={q.error} />;
  const picks = q.data ?? [];
  if (picks.length === 0)
    return <Empty>No open picks yet. New ones are made after each CSE session closes.</Empty>;

  const groups: { title: string; note: string; rows: Pick[] }[] = [
    {
      title: "Short-term trades",
      note: "Days to a few weeks. Bought on paper when the price reaches the buy price.",
      rows: picks.filter((p) => p.kind === "Trade"),
    },
    {
      title: "Long-term holds (3 to 5 years)",
      note: "Only strong, steady dividend payers. The stop counts on weekly closes.",
      rows: picks.filter((p) => p.kind === "LongTermHold"),
    },
  ];

  return (
    <div className="space-y-6">
      {groups.map((g) => (
        <Card key={g.title} className="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-border">
            <div className="flex items-center gap-2">
              <span className="font-medium">{g.title}</span>
              <Badge variant="secondary">{g.rows.length}</Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">{g.note}</p>
          </div>
          {g.rows.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">None open right now.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Stock</TableHead>
                    <TableHead className="text-right">Now</TableHead>
                    <TableHead className="text-right">Buy at</TableHead>
                    <TableHead className="text-right">Target</TableHead>
                    <TableHead className="text-right">Stop-loss</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Why</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {g.rows.map((p) => (
                    <TableRow key={p.id} className="align-top">
                      <TableCell>
                        <StockLink symbol={p.symbol} />
                        <p className="text-xs text-muted-foreground">
                          {p.confidence} confidence · score {p.score}
                        </p>
                        <p className="text-xs text-muted-foreground">Picked {date(p.sessionDate)}</p>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{price(p.lastPrice ?? p.priceAtCreate)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {price(p.buyPrice)}
                        {p.status === "Waiting" && (
                          <p className="text-xs text-muted-foreground">by {date(p.buyBy)}</p>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {price(p.targetPrice)}
                        <p className={cn("text-xs", tone(p.netGainAtTargetPercent))}>
                          {p.targetPrice == null ? "dividends" : `${pct(p.netGainAtTargetPercent)} after fees`}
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
          )}
        </Card>
      ))}
    </div>
  );
}

function HoldingReviews() {
  const q = useQuery({ queryKey: ["recommendations", "holdings"], queryFn: recommendationsService.holdings });
  if (q.isLoading) return <Loading />;
  if (q.isError) return <ErrorCard error={q.error} />;
  const rows = q.data ?? [];
  if (rows.length === 0)
    return <Empty>No reviews yet. Your CSE holdings are reviewed after each session closes.</Empty>;

  return (
    <Card className="p-0 overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <span className="font-medium">Review of your CSE holdings</span>
        <p className="text-xs text-muted-foreground mt-0.5">
          From the close on {date(rows[0].sessionDate)}. Targets sit above your break-even price after fees. Each
          verdict is graded after 20 sessions against the ASPI.
        </p>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Stock</TableHead>
              <TableHead>Verdict</TableHead>
              <TableHead className="text-right">Close</TableHead>
              <TableHead className="text-right">Target</TableHead>
              <TableHead className="text-right">Stop-loss</TableHead>
              <TableHead>Why</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((p) => (
              <TableRow key={p.id} className="align-top">
                <TableCell>
                  <StockLink symbol={p.symbol} />
                  <p className="text-xs text-muted-foreground">score {p.score}</p>
                </TableCell>
                <TableCell>
                  {p.verdict && (
                    <span className={cn("rounded px-2 py-0.5 text-xs font-medium", VERDICT_STYLE[p.verdict])}>
                      {p.verdict}
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">{price(p.priceAtCreate)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {price(p.targetPrice)}
                  <p className={cn("text-xs", tone(p.netGainAtTargetPercent))}>
                    {pct(p.netGainAtTargetPercent)} on your cost
                  </p>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {price(p.stopLoss)}
                  <p className={cn("text-xs", tone(p.netLossAtStopPercent))}>
                    {pct(p.netLossAtStopPercent)} on your cost
                  </p>
                </TableCell>
                <TableCell className="min-w-64">
                  <Reasons pick={p} max={4} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}

function ScoreTable({ title, note, lines, label }: { title: string; note?: string; lines: ScoreLine[]; label: string }) {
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
                <TableHead className="text-right">Beat the ASPI</TableHead>
                <TableHead className="text-right">Average return</TableHead>
                <TableHead className="text-right">ASPI same days</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((l) => (
                <TableRow key={l.group}>
                  <TableCell className="font-medium">{l.group}</TableCell>
                  <TableCell className="text-right tabular-nums">{l.closed}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {l.beatAspi} ({l.closed ? Math.round((l.beatAspi / l.closed) * 100) : 0}%)
                  </TableCell>
                  <TableCell className={cn("text-right tabular-nums", tone(l.avgNetReturnPercent))}>
                    {pct(l.avgNetReturnPercent)}
                  </TableCell>
                  <TableCell className={cn("text-right tabular-nums", tone(l.avgAspiReturnPercent))}>
                    {pct(l.avgAspiReturnPercent)}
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
  const q = useQuery({ queryKey: ["recommendations", "scoreboard"], queryFn: recommendationsService.scoreboard });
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
        note="Returns after the 1.12% fee on each side, plus dividends after tax. A pick is good only if it beat the ASPI over the same days."
        lines={s.byKind}
        label="Kind"
      />
      <ScoreTable title="By confidence" lines={s.byConfidence} label="Confidence" />
      <ScoreTable
        title="By signal"
        note="Which reasons behind the picks have actually worked."
        lines={s.bySignal}
        label="Signal"
      />
      <ScoreTable
        title="Your holding reviews"
        note="Hold and Add were right if the stock beat the ASPI over the next 20 sessions; Trim and Sell if it didn't."
        lines={s.byVerdict}
        label="Verdict"
      />
    </div>
  );
}

function PastPicks() {
  const q = useQuery({ queryKey: ["recommendations", "closed"], queryFn: () => recommendationsService.picks("closed") });
  if (q.isLoading) return <Loading />;
  if (q.isError) return <ErrorCard error={q.error} />;
  const rows = q.data ?? [];
  if (rows.length === 0) return <Empty>No closed picks yet.</Empty>;

  return (
    <Card className="p-0 overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Stock</TableHead>
              <TableHead>Kind</TableHead>
              <TableHead>Result</TableHead>
              <TableHead className="text-right">Bought</TableHead>
              <TableHead className="text-right">Sold</TableHead>
              <TableHead className="text-right">After fees</TableHead>
              <TableHead className="text-right">ASPI</TableHead>
              <TableHead>Beat ASPI</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <StockLink symbol={p.symbol} />
                  <p className="text-xs text-muted-foreground">Picked {date(p.sessionDate)}</p>
                </TableCell>
                <TableCell className="text-sm">{p.kind === "Trade" ? "Trade" : "Long-term hold"}</TableCell>
                <TableCell className="text-sm">
                  {STATUS_LABEL[p.status]}
                  {p.closedOn && <p className="text-xs text-muted-foreground">{date(p.closedOn)}</p>}
                </TableCell>
                <TableCell className="text-right tabular-nums">{price(p.entryPrice)}</TableCell>
                <TableCell className="text-right tabular-nums">{price(p.exitPrice)}</TableCell>
                <TableCell className={cn("text-right tabular-nums", tone(p.netReturnPercent))}>
                  {pct(p.netReturnPercent)}
                </TableCell>
                <TableCell className={cn("text-right tabular-nums", tone(p.aspiReturnPercent))}>
                  {pct(p.aspiReturnPercent)}
                </TableCell>
                <TableCell>
                  {p.beatAspi == null ? (
                    <span className="text-xs text-muted-foreground">—</span>
                  ) : p.beatAspi ? (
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
