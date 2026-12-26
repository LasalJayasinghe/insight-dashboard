import { useState, useEffect, useMemo, useRef } from "react";
import { Menu, Moon, Search, Sun, ChevronRight } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useProfile } from "@/hooks/use-profile";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link, useNavigate } from "@tanstack/react-router";
import { useTheme } from "@/hooks/use-theme";
import { logout } from "@/lib/auth";
import type { IntradayPoint } from "@/services/stock-service";
import { useIntraday, useStockOptions } from "@/hooks/use-market-queries";
import { NotificationBell } from "@/components/layout/notification-bell";
import { formatRs } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SkeletonRows } from "@/components/ui/skeleton";

interface TopbarProps {
  onToggleSidebar: () => void;
}

function IconButton({
  label,
  onClick,
  children,
  className,
  tour,
}: {
  label: string;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
  /** Marks the button for the welcome guide. */
  tour?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      data-tour={tour}
      onClick={onClick}
      className={cn(
        "relative grid size-9 cursor-pointer place-items-center border border-hairline bg-card text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Topbar({ onToggleSidebar }: TopbarProps) {
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [clock, setClock] = useState("");
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Loaded the first time someone types in the search box (not on every page load), then shared
  // through the query cache across pages.
  const [searchUsed, setSearchUsed] = useState(false);
  useEffect(() => {
    if (search.trim()) setSearchUsed(true);
  }, [search]);
  const stockOptionsQ = useStockOptions(searchUsed);
  const intradayQ = useIntraday(searchUsed);
  const stocks = stockOptionsQ.data ?? [];
  const loading = searchUsed && stockOptionsQ.isPending;
  const intradayMap = useMemo(() => {
    const map: Record<string, IntradayPoint> = {};
    for (const item of intradayQ.data ?? []) map[item.symbol.toUpperCase()] = item;
    return map;
  }, [intradayQ.data]);

  useEffect(() => {
    const tick = () =>
      setClock(
        new Date().toLocaleTimeString("en-GB", {
          timeZone: "Asia/Colombo",
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredStocks = stocks
    .filter((s) => {
      const q = search.trim().toLowerCase();
      if (!q) return false;
      return s.symbol.toLowerCase().includes(q) || (s.name && s.name.toLowerCase().includes(q));
    })
    .slice(0, 8);

  const handleSelectStock = (symbol: string) => {
    setIsOpen(false);
    setSearch("");
    void navigate({ to: "/desk", search: { market: "cse", symbol } });
  };

  const handleSignOut = async () => {
    await logout();
    await navigate({ to: "/login" });
  };

  const [userName, setUserName] = useState("User");
  const [userInitials, setUserInitials] = useState("AM");
  const { data: profile } = useProfile();
  const avatarUrl = profile?.avatarUrl || null;

  useEffect(() => {
    const fn = localStorage.getItem("firstName") || "User";
    const ln = localStorage.getItem("lastName") || "";
    setUserName(`${fn} ${ln}`.trim());

    const fInit = (fn || "A")[0];
    const lInit = (ln || "M")[0];
    setUserInitials(`${fInit}${lInit}`.toUpperCase());
  }, []);

  return (
    <header className="sticky top-0 z-30 h-16 shrink-0 border-b border-hairline bg-background/90 backdrop-blur-md">
      <div className="grid h-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3 sm:gap-3 md:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <IconButton label="Toggle navigation" onClick={onToggleSidebar} tour="menu">
            <Menu className="size-4" />
          </IconButton>
          <div className="hidden lg:block">
            <div className="label-caps">Colombo · CSE</div>
            <div className="font-mono text-xs tabular-nums">{clock}</div>
          </div>
        </div>

        {/* Search (shown on phones too; the results drop down full-width there) */}
        <div ref={searchContainerRef} className="relative mx-auto w-full max-w-xl">
          <div className="relative" data-tour="search">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onFocus={() => setIsOpen(true)}
              onChange={(e) => {
                setSearch(e.target.value);
                setIsOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setIsOpen(false);
              }}
              placeholder="Search a symbol — COMBANK, JKH, LOLC…"
              className="w-full border border-hairline bg-card py-2.5 pr-9 pl-9 font-mono text-base sm:text-xs text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setIsOpen(false);
                }}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            )}
          </div>

          {isOpen && search.trim().length > 0 && (
            <div className="animate-in fade-in-0 fixed inset-x-2 top-16 z-50 border sm:absolute sm:inset-x-0 sm:top-full sm:mt-1 border-hairline bg-popover shadow-card duration-150">
              <div className="flex items-center justify-between border-b border-hairline px-3 py-2">
                <span className="label-caps">Results</span>
                <span className="label-caps hidden opacity-60 sm:inline">Enter to view</span>
              </div>

              <div className="max-h-72 overflow-y-auto">
                {loading ? (
                  <SkeletonRows rows={4} avatar={false} className="divide-hairline" />
                ) : filteredStocks.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    Nothing matches “{search}”
                  </div>
                ) : (
                  filteredStocks.map((s) => {
                    const intraday = intradayMap[s.symbol.toUpperCase()];
                    const price = intraday?.price;
                    const changePct = intraday?.percentage;
                    const isUp = changePct !== undefined && changePct >= 0;

                    return (
                      <button
                        key={s.symbol}
                        type="button"
                        onClick={() => handleSelectStock(s.symbol)}
                        className="group flex w-full items-center justify-between gap-3 border-b border-hairline/60 px-3 py-2.5 text-left transition-colors last:border-0 hover:bg-secondary"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="w-20 shrink-0 truncate font-mono text-xs font-semibold sm:w-24">
                            {s.symbol}
                          </span>
                          <span className="min-w-0 truncate text-xs text-muted-foreground">
                            {s.name}
                          </span>
                        </div>

                        <div className="flex shrink-0 items-center gap-3">
                          {price !== undefined && (
                            <span className="font-mono text-xs tabular-nums">
                              {formatRs(price)}
                            </span>
                          )}
                          {changePct !== undefined && (
                            <span
                              className={cn(
                                "font-mono text-xs tabular-nums",
                                isUp ? "text-success" : "text-destructive",
                              )}
                            >
                              {isUp ? "+" : ""}
                              {changePct.toFixed(2)}%
                            </span>
                          )}
                          <ChevronRight className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <IconButton label="Toggle theme" onClick={toggle}>
            {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </IconButton>

          <NotificationBell />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex cursor-pointer items-center gap-2 border border-hairline bg-card p-1 transition-colors hover:bg-secondary md:pr-3"
              >
                <Avatar className="size-7 rounded-none">
                  {avatarUrl && (
                    <AvatarImage src={avatarUrl} alt="" className="rounded-none object-cover" />
                  )}
                  <AvatarFallback className="rounded-none bg-primary font-mono text-[11px] font-semibold text-primary-foreground">
                    {userInitials}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden max-w-[120px] truncate text-xs font-medium md:inline">
                  {userName}
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-none border-hairline p-0">
              <DropdownMenuLabel className="label-caps px-3 py-2.5">Account</DropdownMenuLabel>
              <DropdownMenuSeparator className="m-0" />
              <DropdownMenuItem asChild className="cursor-pointer rounded-none px-3 py-2.5 text-xs">
                <Link to="/profile">Profile details</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild className="cursor-pointer rounded-none px-3 py-2.5 text-xs">
                <Link to="/settings">Settings & preferences</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="m-0" />
              <DropdownMenuItem
                className="cursor-pointer rounded-none px-3 py-2.5 text-xs text-destructive focus:bg-destructive/10 focus:text-destructive"
                onClick={handleSignOut}
              >
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
