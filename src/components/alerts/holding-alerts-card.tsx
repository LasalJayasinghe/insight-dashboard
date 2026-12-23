// Smarter alerts on holdings: one set of switches that watches everything the user holds,
// plus the list of holding alerts sent recently.
import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { Briefcase, Newspaper, TrendingUp, BarChart3, Coins, Mountain } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { apiErrorMessage } from "@/lib/api-error";
import {
  holdingAlertsService,
  type HoldingAlertEvent,
  type HoldingAlertKind,
  type HoldingAlertSettings,
} from "@/services/holding-alerts-service";

export const holdingAlertSettingsKey = ["holding-alerts", "settings"] as const;
export const holdingAlertEventsKey = ["holding-alerts", "events"] as const;

const DEFAULT_PERCENT = 5;
const DEFAULT_VOLUME = 3;

const KIND_ICON: Record<HoldingAlertKind, typeof TrendingUp> = {
  PercentMove: TrendingUp,
  VolumeSpike: BarChart3,
  FiftyTwoWeekHigh: Mountain,
  FiftyTwoWeekLow: Mountain,
  Dividend: Coins,
  News: Newspaper,
};

/** Form state keeps the numbers as text so a half-typed value isn't snapped back. */
interface FormState {
  enabled: boolean;
  percentOn: boolean;
  percent: string;
  volumeOn: boolean;
  volume: string;
  fiftyTwoWeekBreaks: boolean;
  newDividends: boolean;
  holdingNews: boolean;
  minNewsImportance: string;
}

function toForm(s: HoldingAlertSettings): FormState {
  return {
    enabled: s.enabled,
    percentOn: s.percentMoveThreshold != null,
    percent: String(s.percentMoveThreshold ?? DEFAULT_PERCENT),
    volumeOn: s.volumeSpikeMultiplier != null,
    volume: String(s.volumeSpikeMultiplier ?? DEFAULT_VOLUME),
    fiftyTwoWeekBreaks: s.fiftyTwoWeekBreaks,
    newDividends: s.newDividends,
    holdingNews: s.holdingNews,
    minNewsImportance: String(s.minNewsImportance),
  };
}

/** Returns the settings to save, or an error message. */
function fromForm(f: FormState): HoldingAlertSettings | string {
  const percent = Number(f.percent);
  const volume = Number(f.volume);
  const importance = Number(f.minNewsImportance);
  if (f.percentOn && !(percent >= 0.5 && percent <= 50))
    return "Daily move must be between 0.5% and 50%.";
  if (f.volumeOn && !(volume >= 1.5 && volume <= 20))
    return "Volume spike must be between 1.5x and 20x.";
  if (!Number.isInteger(importance) || importance < 1 || importance > 10)
    return "News importance must be a whole number from 1 to 10.";
  return {
    enabled: f.enabled,
    percentMoveThreshold: f.percentOn ? percent : null,
    volumeSpikeMultiplier: f.volumeOn ? volume : null,
    fiftyTwoWeekBreaks: f.fiftyTwoWeekBreaks,
    newDividends: f.newDividends,
    holdingNews: f.holdingNews,
    minNewsImportance: importance,
  };
}

function Row({
  id,
  label,
  hint,
  checked,
  onChange,
  disabled,
  children,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 border-b border-border/60 last:border-0">
      <div className="min-w-0">
        <Label htmlFor={id} className="font-medium">
          {label}
        </Label>
        <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {children}
        <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} />
      </div>
    </div>
  );
}

export function HoldingAlertsCard() {
  const queryClient = useQueryClient();
  const settingsQuery = useQuery({
    queryKey: holdingAlertSettingsKey,
    queryFn: holdingAlertsService.getSettings,
  });
  const eventsQuery = useQuery({
    queryKey: holdingAlertEventsKey,
    queryFn: () => holdingAlertsService.events(10),
    refetchInterval: 2 * 60_000,
  });

  const [form, setForm] = useState<FormState | null>(null);
  useEffect(() => {
    if (settingsQuery.data) setForm(toForm(settingsQuery.data));
  }, [settingsQuery.data]);

  const save = useMutation({
    mutationFn: holdingAlertsService.saveSettings,
    onSuccess: (saved) => {
      queryClient.setQueryData(holdingAlertSettingsKey, saved);
      toast.success(saved.enabled ? "Holding alerts are on" : "Holding alerts saved (off)");
    },
    onError: (e) => toast.error(apiErrorMessage(e, "Couldn't save holding alerts")),
  });

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => (f ? { ...f, [key]: value } : f));

  const onSave = () => {
    if (!form) return;
    const result = fromForm(form);
    if (typeof result === "string") {
      toast.error(result);
      return;
    }
    save.mutate(result);
  };

  const dirty =
    !!form &&
    !!settingsQuery.data &&
    JSON.stringify(form) !== JSON.stringify(toForm(settingsQuery.data));
  const off = !form?.enabled;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
      <Card className="p-5 lg:col-span-3 gradient-card border-border shadow-card">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="size-9 rounded-md bg-muted grid place-items-center shrink-0">
              <Briefcase className="size-4 text-muted-foreground" />
            </div>
            <div>
              <h2 className="font-semibold">Smarter alerts on your holdings</h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                No setup per stock: we watch everything in your portfolios and notify you by
                Telegram and push.
              </p>
            </div>
          </div>
          {form && (
            <Switch
              aria-label="Turn holding alerts on or off"
              checked={form.enabled}
              onCheckedChange={(v) => set("enabled", v)}
            />
          )}
        </div>

        {settingsQuery.isPending || !form ? (
          <div className="mt-4 space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : settingsQuery.isError ? (
          <p className="mt-4 text-sm text-destructive">
            {apiErrorMessage(settingsQuery.error, "Couldn't load holding alerts")}
          </p>
        ) : (
          <>
            <div className={off ? "mt-3 opacity-60" : "mt-3"}>
              <Row
                id="ha-percent"
                label="Big daily move"
                hint="A CSE holding's change since yesterday's close, or a crypto holding's 24h change."
                checked={form.percentOn}
                onChange={(v) => set("percentOn", v)}
                disabled={off}
              >
                <Input
                  aria-label="Daily move threshold in percent"
                  type="number"
                  min={0.5}
                  max={50}
                  step={0.5}
                  value={form.percent}
                  onChange={(e) => set("percent", e.target.value)}
                  disabled={off || !form.percentOn}
                  className="h-8 w-20 text-right"
                />
                <span className="text-xs text-muted-foreground w-4">%</span>
              </Row>
              <Row
                id="ha-volume"
                label="Volume spike"
                hint="Today's CSE share volume against the 20-day average."
                checked={form.volumeOn}
                onChange={(v) => set("volumeOn", v)}
                disabled={off}
              >
                <Input
                  aria-label="Volume spike multiple"
                  type="number"
                  min={1.5}
                  max={20}
                  step={0.5}
                  value={form.volume}
                  onChange={(e) => set("volume", e.target.value)}
                  disabled={off || !form.volumeOn}
                  className="h-8 w-20 text-right"
                />
                <span className="text-xs text-muted-foreground w-4">x</span>
              </Row>
              <Row
                id="ha-52w"
                label="52-week high or low"
                hint="A CSE holding trades past its range of the last year."
                checked={form.fiftyTwoWeekBreaks}
                onChange={(v) => set("fiftyTwoWeekBreaks", v)}
                disabled={off}
              />
              <Row
                id="ha-dividend"
                label="New dividend"
                hint="CSE announces a dividend for a stock you hold."
                checked={form.newDividends}
                onChange={(v) => set("newDividends", v)}
                disabled={off}
              />
              <Row
                id="ha-news"
                label="News on your holdings"
                hint="Checked news that names a holding, at or above this importance (1–10)."
                checked={form.holdingNews}
                onChange={(v) => set("holdingNews", v)}
                disabled={off}
              >
                <Input
                  aria-label="Minimum news importance"
                  type="number"
                  min={1}
                  max={10}
                  step={1}
                  value={form.minNewsImportance}
                  onChange={(e) => set("minNewsImportance", e.target.value)}
                  disabled={off || !form.holdingNews}
                  className="h-8 w-20 text-right"
                />
                <span className="w-4" />
              </Row>
            </div>
            <div className="mt-4 flex items-center justify-end gap-2">
              {dirty && (
                <Button
                  variant="ghost"
                  onClick={() => settingsQuery.data && setForm(toForm(settingsQuery.data))}
                >
                  Reset
                </Button>
              )}
              <Button onClick={onSave} disabled={!dirty || save.isPending}>
                {save.isPending ? "Saving…" : "Save"}
              </Button>
            </div>
          </>
        )}
      </Card>

      <Card className="p-5 lg:col-span-2 gradient-card border-border shadow-card">
        <h2 className="font-semibold">Recent holding alerts</h2>
        <p className="text-xs text-muted-foreground mt-0.5">Last 7 days</p>
        <RecentEvents
          events={eventsQuery.data ?? []}
          loading={eventsQuery.isPending}
          error={eventsQuery.isError}
        />
      </Card>
    </div>
  );
}

function RecentEvents({
  events,
  loading,
  error,
}: {
  events: HoldingAlertEvent[];
  loading: boolean;
  error: boolean;
}) {
  if (loading)
    return (
      <div className="mt-4 space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  if (error)
    return <p className="mt-4 text-sm text-muted-foreground">Couldn't load recent alerts.</p>;
  if (events.length === 0)
    return (
      <p className="mt-4 text-sm text-muted-foreground">
        Nothing yet. Alerts on your holdings will show here.
      </p>
    );

  return (
    <ul className="mt-3 divide-y divide-border/60">
      {events.map((e) => {
        const Icon = KIND_ICON[e.kind] ?? TrendingUp;
        return (
          <li key={e.id} className="flex items-start gap-3 py-2.5">
            <Icon
              className={
                e.kind === "FiftyTwoWeekLow"
                  ? "size-4 mt-0.5 shrink-0 rotate-180 text-muted-foreground"
                  : "size-4 mt-0.5 shrink-0 text-muted-foreground"
              }
            />
            <div className="min-w-0">
              <p className="text-sm font-medium break-words">{e.title}</p>
              <p className="text-xs text-muted-foreground break-words">{e.body}</p>
              <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                {formatDistanceToNow(new Date(e.sentAt), { addSuffix: true })}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
