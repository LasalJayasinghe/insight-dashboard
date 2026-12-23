import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BellRing, Filter, Play, Plus, Save, Trash2, X } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { isAuthenticated } from "@/lib/auth";
import { apiErrorMessage } from "@/lib/api-error";
import { cn } from "@/lib/utils";
import {
  SCREEN_FIELDS,
  screensService,
  type SavedScreen,
  type ScreenCriterion,
  type ScreenField,
  type ScreenOp,
  type ScreenRow,
} from "@/services/screens-service";

export const Route = createFileRoute("/screens")({
  beforeLoad: () => {
    if (typeof window !== "undefined" && !isAuthenticated()) {
      throw redirect({ to: "/login" });
    }
  },
  head: () => ({
    meta: [
      { title: "Stock Screens — AlertMe Trading" },
      {
        name: "description",
        content:
          "Filter every CSE stock on valuation, yield and size, and get alerts on new matches.",
      },
    ],
  }),
  component: ScreensPage,
});

const screensKey = ["screens"] as const;

/** A filter being edited: the value stays text so a half-typed number isn't snapped back. */
interface DraftCriterion {
  field: ScreenField;
  op: ScreenOp;
  value: string;
}

const PRESETS: { name: string; criteria: DraftCriterion[] }[] = [
  {
    name: "Value",
    criteria: [
      { field: "PriceToEarnings", op: "Lte", value: "8" },
      { field: "PriceToBook", op: "Lte", value: "1" },
    ],
  },
  { name: "Income", criteria: [{ field: "DividendYield", op: "Gte", value: "6" }] },
  {
    name: "Quality",
    criteria: [
      { field: "Roe", op: "Gte", value: "15" },
      { field: "DebtToEquity", op: "Lte", value: "1" },
    ],
  },
  { name: "Near 52-week high", criteria: [{ field: "BelowHigh52Percent", op: "Lte", value: "3" }] },
];

const toDraft = (c: ScreenCriterion): DraftCriterion => ({ ...c, value: String(c.value) });

function parseCriteria(draft: DraftCriterion[]): ScreenCriterion[] | string {
  if (draft.length === 0) return "Add at least one filter.";
  const out: ScreenCriterion[] = [];
  for (const d of draft) {
    const value = Number(d.value);
    if (d.value.trim() === "" || !Number.isFinite(value)) {
      const label = SCREEN_FIELDS.find((f) => f.field === d.field)?.label ?? d.field;
      return `Enter a number for ${label}.`;
    }
    out.push({ field: d.field, op: d.op, value });
  }
  return out;
}

const num = (v: number | null, digits = 2, suffix = "") =>
  v == null ? "—" : `${v.toLocaleString("en-US", { maximumFractionDigits: digits })}${suffix}`;

function ScreensPage() {
  const queryClient = useQueryClient();
  const saved = useQuery({ queryKey: screensKey, queryFn: screensService.list });

  const [draft, setDraft] = useState<DraftCriterion[]>(PRESETS[0].criteria);
  const [selected, setSelected] = useState<SavedScreen | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saveAlert, setSaveAlert] = useState(true);

  const run = useMutation({
    mutationFn: screensService.run,
    onError: (e) => toast.error(apiErrorMessage(e, "Couldn't run the screen")),
  });

  const save = useMutation({
    mutationFn: async (input: {
      name: string;
      criteria: ScreenCriterion[];
      alertOnNewMatches: boolean;
    }) => (selected ? screensService.update(selected.id, input) : screensService.create(input)),
    onSuccess: (s) => {
      void queryClient.invalidateQueries({ queryKey: screensKey });
      setSelected(s);
      setSaveOpen(false);
      toast.success(`Saved "${s.name}"`);
    },
    onError: (e) => toast.error(apiErrorMessage(e, "Couldn't save the screen")),
  });

  const remove = useMutation({
    mutationFn: screensService.remove,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: screensKey });
      setSelected(null);
      toast.success("Screen deleted");
    },
    onError: (e) => toast.error(apiErrorMessage(e, "Couldn't delete the screen")),
  });

  const runDraft = (criteria = draft) => {
    const parsed = parseCriteria(criteria);
    if (typeof parsed === "string") return toast.error(parsed);
    run.mutate(parsed);
  };

  const openScreen = (s: SavedScreen) => {
    setSelected(s);
    const d = s.criteria.map(toDraft);
    setDraft(d);
    runDraft(d);
  };

  const startNew = (criteria: DraftCriterion[]) => {
    setSelected(null);
    setDraft(criteria);
    run.reset();
  };

  const openSave = () => {
    if (typeof parseCriteria(draft) === "string")
      return toast.error(parseCriteria(draft) as string);
    setSaveName(selected?.name ?? "");
    setSaveAlert(selected?.alertOnNewMatches ?? true);
    setSaveOpen(true);
  };

  const submitSave = () => {
    const criteria = parseCriteria(draft);
    if (typeof criteria === "string") return toast.error(criteria);
    if (!saveName.trim()) return toast.error("Give the screen a name.");
    save.mutate({ name: saveName.trim(), criteria, alertOnNewMatches: saveAlert });
  };

  const update = (i: number, patch: Partial<DraftCriterion>) =>
    setDraft((d) => d.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  const unusedField =
    SCREEN_FIELDS.find((f) => !draft.some((d) => d.field === f.field))?.field ?? "Price";

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Stock Screens</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Filter every CSE stock at once. Save a screen to get an alert after the close when a
              stock newly matches.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          {/* ── Saved screens and presets ─────────────────────────── */}
          <Card className="p-4 gradient-card border-border shadow-card lg:col-span-1 space-y-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
                Your screens
              </p>
              {saved.isPending ? (
                <div className="space-y-2">
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-9 w-full" />
                </div>
              ) : saved.isError ? (
                <p className="text-sm text-muted-foreground">Couldn't load your screens.</p>
              ) : saved.data.length === 0 ? (
                <p className="text-sm text-muted-foreground">None saved yet.</p>
              ) : (
                <ul className="space-y-1">
                  {saved.data.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => openScreen(s)}
                        className={cn(
                          "w-full text-left rounded-md px-2.5 py-2 text-sm hover:bg-muted flex items-center justify-between gap-2",
                          selected?.id === s.id && "bg-muted font-medium",
                        )}
                      >
                        <span className="truncate">{s.name}</span>
                        <span className="flex items-center gap-1.5 shrink-0 text-xs text-muted-foreground">
                          {s.alertOnNewMatches && (
                            <BellRing className="size-3.5" aria-label="Alerts on" />
                          )}
                          {s.lastMatchCount != null && s.lastMatchCount}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
                Start from
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <Button
                    key={p.name}
                    variant="outline"
                    size="sm"
                    onClick={() => startNew(p.criteria)}
                  >
                    {p.name}
                  </Button>
                ))}
              </div>
            </div>
          </Card>

          {/* ── Filter builder ─────────────────────────────────────── */}
          <Card className="p-4 gradient-card border-border shadow-card lg:col-span-3">
            <div className="flex items-center justify-between gap-3 mb-3">
              <p className="font-medium flex items-center gap-2">
                <Filter className="size-4 text-muted-foreground" />
                {selected ? selected.name : "New screen"}
              </p>
              {selected && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  onClick={() => remove.mutate(selected.id)}
                  disabled={remove.isPending}
                >
                  <Trash2 className="size-4" /> Delete
                </Button>
              )}
            </div>

            <div className="space-y-2">
              {draft.map((c, i) => {
                const unit = SCREEN_FIELDS.find((f) => f.field === c.field)?.unit;
                return (
                  <div key={i} className="flex flex-wrap items-center gap-2">
                    <Select
                      value={c.field}
                      onValueChange={(v) => update(i, { field: v as ScreenField })}
                    >
                      <SelectTrigger className="h-9 w-48" aria-label="Field">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SCREEN_FIELDS.map((f) => (
                          <SelectItem key={f.field} value={f.field}>
                            {f.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={c.op} onValueChange={(v) => update(i, { op: v as ScreenOp })}>
                      <SelectTrigger className="h-9 w-28" aria-label="Comparison">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Gte">at least</SelectItem>
                        <SelectItem value="Lte">at most</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input
                      type="number"
                      aria-label="Value"
                      value={c.value}
                      onChange={(e) => update(i, { value: e.target.value })}
                      className="h-9 w-28 text-right"
                    />
                    <span className="text-xs text-muted-foreground w-14">{unit}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Remove filter"
                      onClick={() => setDraft((d) => d.filter((_, j) => j !== i))}
                    >
                      <X className="size-4" />
                    </Button>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setDraft((d) => [...d, { field: unusedField, op: "Gte", value: "" }])
                }
                disabled={draft.length >= 10}
              >
                <Plus className="size-4" /> Add filter
              </Button>
              <div className="flex gap-2">
                <Button variant="outline" onClick={openSave}>
                  <Save className="size-4" /> {selected ? "Save changes" : "Save screen"}
                </Button>
                <Button onClick={() => runDraft()} disabled={run.isPending}>
                  <Play className="size-4" /> {run.isPending ? "Running…" : "Run"}
                </Button>
              </div>
            </div>
          </Card>
        </div>

        <Results rows={run.data} loading={run.isPending} />
      </div>

      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected ? "Save changes" : "Save screen"}</DialogTitle>
            <DialogDescription>
              Changing the filters resets the alert baseline, so the next check won't list every
              current match.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="screen-name">Name</Label>
              <Input
                id="screen-name"
                value={saveName}
                maxLength={100}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder="e.g. Cheap banks"
              />
            </div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="screen-alert">Alert me on new matches</Label>
                <p className="text-xs text-muted-foreground">
                  Checked after each trading day, by Telegram and push.
                </p>
              </div>
              <Switch id="screen-alert" checked={saveAlert} onCheckedChange={setSaveAlert} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSaveOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitSave} disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

function Results({ rows, loading }: { rows: ScreenRow[] | undefined; loading: boolean }) {
  if (loading)
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  if (!rows)
    return (
      <Card className="p-8 text-center text-sm text-muted-foreground">
        Pick a screen or set filters, then Run.
      </Card>
    );
  if (rows.length === 0)
    return (
      <Card className="p-8 text-center text-sm text-muted-foreground">
        No CSE stock matches every filter right now.
      </Card>
    );

  return (
    <Card className="p-0 overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center gap-2">
        <span className="font-medium">Matches</span>
        <Badge variant="secondary">{rows.length}</Badge>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Stock</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">Day</TableHead>
              <TableHead className="text-right">P/E</TableHead>
              <TableHead className="text-right">P/BV</TableHead>
              <TableHead className="text-right">Yield</TableHead>
              <TableHead className="text-right">ROE</TableHead>
              <TableHead className="text-right">D/E</TableHead>
              <TableHead className="text-right">Mkt cap (mn)</TableHead>
              <TableHead className="text-right">From 52w high</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.symbol}>
                <TableCell>
                  <Link
                    to="/desk"
                    search={{ market: "cse", symbol: r.symbol }}
                    className="font-medium hover:underline"
                  >
                    {r.symbol.split(".")[0]}
                  </Link>
                  <p className="text-xs text-muted-foreground truncate max-w-56">{r.name}</p>
                </TableCell>
                <TableCell className="text-right tabular-nums">{num(r.price)}</TableCell>
                <TableCell
                  className={cn(
                    "text-right tabular-nums",
                    r.changePercent > 0 && "text-success",
                    r.changePercent < 0 && "text-destructive",
                  )}
                >
                  {num(r.changePercent, 2, "%")}
                </TableCell>
                <TableCell className="text-right tabular-nums">{num(r.priceToEarnings)}</TableCell>
                <TableCell className="text-right tabular-nums">{num(r.priceToBook)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {num(r.dividendYield, 2, "%")}
                </TableCell>
                <TableCell className="text-right tabular-nums">{num(r.roe, 1, "%")}</TableCell>
                <TableCell className="text-right tabular-nums">{num(r.debtToEquity)}</TableCell>
                <TableCell className="text-right tabular-nums">{num(r.marketCapMn, 0)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {num(r.belowHigh52Percent, 1, "%")}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}
