import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deskService, type DeskBoardRow, type DeskMarket } from "@/services/desk-service";

const shortCode = (s: string) => s.replace(/\.N0000$/, "");

/**
 * Add several symbols to the watchlist at once, picked from the market board (every CSE stock or
 * every tracked pair), so it needs no extra list from the server. Replaces the old Watchlist page.
 */
export function WatchPicker({
  open,
  onOpenChange,
  board,
  watched,
  market,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  board: DeskBoardRow[];
  watched: Set<string>;
  market: DeskMarket;
  onAdded: () => void;
}) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const options = useMemo(() => {
    const q = query.trim().toUpperCase();
    return board
      .filter((r) => !watched.has(r.symbol))
      .filter((r) => !q || r.symbol.includes(q) || r.name.toUpperCase().includes(q))
      .sort((a, b) => a.symbol.localeCompare(b.symbol));
  }, [board, watched, query]);

  const toggle = (symbol: string) =>
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(symbol)) next.delete(symbol);
      else next.add(symbol);
      return next;
    });

  const close = (o: boolean) => {
    if (!o) {
      setQuery("");
      setPicked(new Set());
    }
    onOpenChange(o);
  };

  const add = async () => {
    setBusy(true);
    const symbols = [...picked];
    const results = await Promise.allSettled(symbols.map((s) => deskService.watch(s, market)));
    const failed = symbols.filter((_, i) => results[i].status === "rejected");
    setBusy(false);
    if (failed.length === 0) toast.success(`Added ${symbols.length} to your watchlist`);
    else if (failed.length < symbols.length)
      toast.warning(
        `Added ${symbols.length - failed.length}; ${failed.map(shortCode).join(", ")} failed`,
      );
    else toast.error("Couldn't add to the watchlist");
    onAdded();
    close(false);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Add to watchlist</DialogTitle>
          <DialogDescription>
            Pick one or more {market === "cse" ? "stocks" : "pairs"} to watch.
          </DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search symbol or name"
            className="pl-9"
            aria-label="Search symbols"
          />
        </div>
        <ScrollArea className="h-72 rounded-md border border-border p-2">
          {options.length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">Nothing left to add.</p>
          ) : (
            <ul className="space-y-0.5">
              {options.map((r) => (
                <li key={r.symbol}>
                  <label className="flex cursor-pointer items-center gap-3 rounded px-2 py-1.5 hover:bg-muted/50">
                    <Checkbox
                      checked={picked.has(r.symbol)}
                      onCheckedChange={() => toggle(r.symbol)}
                    />
                    <span className="font-mono text-sm font-semibold">{shortCode(r.symbol)}</span>
                    <span className="truncate text-xs text-muted-foreground">{r.name}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)}>
            Cancel
          </Button>
          <Button disabled={picked.size === 0 || busy} onClick={() => void add()}>
            {busy ? "Adding…" : `Add ${picked.size || ""}`.trim()}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
