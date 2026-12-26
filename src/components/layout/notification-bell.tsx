import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bell, BellOff } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { alertsService, type TriggeredAlert } from "@/services/alerts-service";
import { holdingAlertsService } from "@/services/holding-alerts-service";
import { cn } from "@/lib/utils";

/** When the list was last opened; anything that fired after it counts as unread. Per browser. */
const SEEN_KEY = "alertsSeenAt";

function readSeenAt(): number {
  if (typeof window === "undefined") return 0;
  return Number(localStorage.getItem(SEEN_KEY) ?? 0) || 0;
}

function describe(a: TriggeredAlert) {
  const name = a.label || a.symbol;
  const target = a.targetPrice.toLocaleString("en-GB", { maximumFractionDigits: 4 });
  return `${name} ${a.isAbove ? "rose above" : "fell below"} ${target}`;
}

/** One line in the bell: a price alert or a holding alert. */
interface BellItem {
  key: string;
  text: string;
  at: Date;
}

/**
 * Header bell: alerts that fired in the last 7 days (the same alerts that go out by push and
 * Telegram). Polls every 2 minutes while the tab is visible; a dot marks ones not yet seen here.
 */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState(0);
  useEffect(() => setSeenAt(readSeenAt()), []);

  const q = useQuery({
    queryKey: ["alerts", "recent-triggers"],
    queryFn: () => alertsService.recentTriggers(20),
    refetchInterval: 2 * 60_000,
    staleTime: 60_000,
  });

  // Smarter alerts on holdings fire through the same channels, so they belong in the same list.
  const holdings = useQuery({
    queryKey: ["holding-alerts", "events", "bell"],
    queryFn: () => holdingAlertsService.events(20),
    refetchInterval: 2 * 60_000,
    staleTime: 60_000,
  });

  const items: BellItem[] = [
    ...(q.data ?? []).map((a) => ({
      key: `p${a.id}`,
      text: describe(a),
      at: new Date(a.lastTriggeredAt),
    })),
    ...(holdings.data ?? []).map((e) => ({
      key: `h${e.id}`,
      text: e.title,
      at: new Date(e.sentAt),
    })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, 20);
  const unread = items.filter((a) => a.at.getTime() > seenAt).length;

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      // Saved now, applied on close: the new-item dots stay visible while the list is open.
      localStorage.setItem(SEEN_KEY, String(Date.now()));
    } else {
      setSeenAt(readSeenAt());
    }
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-tour="notifications"
          aria-label={unread > 0 ? `Notifications: ${unread} new` : "Notifications"}
          className="relative grid size-9 cursor-pointer place-items-center border border-hairline bg-card text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
        >
          <Bell className="size-4" />
          {unread > 0 && (
            <span className="absolute top-1 right-1 grid min-w-3.5 place-items-center rounded-full bg-accent px-0.5 font-mono text-[9px] leading-3.5 font-bold text-accent-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[min(22rem,calc(100vw-1rem))] rounded-none border-hairline p-0"
      >
        <div className="flex items-center justify-between border-b border-hairline px-3 py-2.5">
          <span className="label-caps">Fired alerts · 7 days</span>
          <Link
            to="/alerts"
            onClick={() => onOpenChange(false)}
            className="label-caps hover:text-foreground"
          >
            Manage →
          </Link>
        </div>

        <div className="max-h-80 overflow-y-auto">
          {q.isPending && holdings.isPending ? (
            <p className="p-4 text-center text-xs text-muted-foreground">Loading…</p>
          ) : q.isError && holdings.isError ? (
            <p className="p-4 text-center text-xs text-muted-foreground">
              Couldn't load notifications.
            </p>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-6 text-center text-xs text-muted-foreground">
              <BellOff className="size-5" />
              No alerts fired in the last 7 days.
            </div>
          ) : (
            <ul>
              {items.map((a) => {
                const isNew = a.at.getTime() > seenAt;
                return (
                  <li
                    key={a.key}
                    className="flex items-start gap-2.5 border-b border-hairline/60 px-3 py-2.5 last:border-0"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "mt-1.5 size-1.5 shrink-0 rounded-full",
                        isNew ? "bg-accent" : "bg-transparent",
                      )}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium break-words">{a.text}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                        {formatDistanceToNow(a.at, { addSuffix: true })}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
