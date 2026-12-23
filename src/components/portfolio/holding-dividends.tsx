import { CalendarClock, CalendarPlus } from "lucide-react";
import type { HoldingDividendDto } from "@/services/portfolio-service";
import { daysUntilCalendarDate, formatCalendarDate } from "@/lib/format";
import { downloadIcs } from "@/lib/ics";
import { cn } from "@/lib/utils";
import { fmt } from "./format";

function DaysLeft({ date }: { date: string }) {
  const days = daysUntilCalendarDate(date);
  if (days === null || days < 0) return null;
  return (
    <span
      className={cn(
        "ml-1.5 rounded px-1 py-px font-mono text-[10px] font-semibold",
        days <= 3 ? "bg-amber-500/10 text-amber-500" : "bg-primary/10 text-primary",
      )}
    >
      {days === 0 ? "today" : `${days}d`}
    </span>
  );
}

/** An upcoming dividend, tagged with its portfolio when the list covers more than one. */
export type UpcomingDividendRow = HoldingDividendDto & { portfolio?: string; currency?: string };

const rowKey = (d: UpcomingDividendRow) =>
  `${d.portfolio ?? ""}-${d.symbol}-${d.recordDate}-${d.dividendPerShare}`;

function exportCalendar(items: UpcomingDividendRow[], currency: string) {
  const events = items.flatMap((d) => {
    const key = rowKey(d);
    const payout = `${d.currency ?? currency} ${fmt(d.expectedPayout)} expected on ${fmt(d.quantity, 0)} shares${d.portfolio ? ` in ${d.portfolio}` : ""}`;
    return [
      {
        uid: `hold-div-${key}-record`,
        date: d.recordDate,
        title: `Record date: ${d.symbol} dividend`,
        description: `${payout} (${fmt(d.dividendPerShare)}/share, before withholding tax). Hold the shares on this date.`,
      },
      ...(d.paymentDate
        ? [
            {
              uid: `hold-div-${key}-pay`,
              date: d.paymentDate,
              title: `Dividend payment: ${d.symbol}`,
              description: payout,
            },
          ]
        : []),
    ];
  });
  downloadIcs(events, "portfolio-dividends", "Portfolio dividends");
}

/** Announced dividends on held stocks, with the payout expected from the held quantity. */
export function HoldingDividends({
  items,
  loading,
  currency,
}: {
  items: UpcomingDividendRow[];
  loading: boolean;
  currency: string;
}) {
  const byPortfolio = items.some((d) => d.portfolio);
  return (
    <div className="rounded-lg border border-border/50 p-4">
      <div className="flex items-center gap-2 mb-3">
        <CalendarClock className="size-4 text-primary" />
        <h3 className="text-sm font-semibold">Upcoming dividends on your holdings</h3>
        {!loading && items.length > 0 && (
          <button
            type="button"
            onClick={() => exportCalendar(items, currency)}
            title="Download record and payment dates as a calendar file (.ics)"
            className="ml-auto inline-flex h-7 cursor-pointer items-center gap-1 rounded border border-border/50 px-2 text-[11px] text-muted-foreground hover:text-foreground"
          >
            <CalendarPlus className="size-3.5" />
            <span className="hidden sm:inline">Add to calendar</span>
          </button>
        )}
      </div>

      {loading ? (
        <p className="text-xs text-muted-foreground">Loading…</p>
      ) : items.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No announced dividends with a future record date for these stocks.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[10px] uppercase tracking-widest text-muted-foreground">
                <th className="text-left font-medium py-1.5">Symbol</th>
                {byPortfolio && <th className="text-left font-medium py-1.5">Portfolio</th>}
                <th className="text-right font-medium py-1.5">DPS</th>
                <th className="text-right font-medium py-1.5">Qty</th>
                <th className="text-right font-medium py-1.5">Expected</th>
                <th className="text-right font-medium py-1.5">Record date</th>
                <th className="text-right font-medium py-1.5">Payment</th>
              </tr>
            </thead>
            <tbody>
              {items.map((d) => (
                <tr
                  key={rowKey(d)}
                  className="border-t border-border/30"
                >
                  <td className="py-2 font-mono font-semibold">{d.symbol}</td>
                  {byPortfolio && (
                    <td className="py-2 max-w-[140px] truncate text-xs text-muted-foreground">
                      {d.portfolio}
                    </td>
                  )}
                  <td className="py-2 text-right tabular">{fmt(d.dividendPerShare)}</td>
                  <td className="py-2 text-right tabular">{fmt(d.quantity, 0)}</td>
                  <td className="py-2 text-right tabular font-semibold text-success">
                    {d.currency ?? currency} {fmt(d.expectedPayout)}
                  </td>
                  <td className="py-2 text-right tabular whitespace-nowrap">
                    {formatCalendarDate(d.recordDate)}
                    <DaysLeft date={d.recordDate} />
                  </td>
                  <td className="py-2 text-right tabular">
                    {d.paymentDate ? formatCalendarDate(d.paymentDate) : (d.paymentDateRaw ?? "—")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[10px] text-muted-foreground">
            Expected payout = quantity held × dividend per share, before withholding tax. You must
            hold the shares on the record date.
          </p>
        </div>
      )}
    </div>
  );
}
