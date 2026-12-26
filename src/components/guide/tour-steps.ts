/**
 * The welcome guide's stops. A step with a `target` spotlights the element marked
 * `data-tour="<target>"`; one without is a centred card. When the target isn't on screen (the
 * sidebar on a phone), the step points at `fallback` instead and adds `fallbackHint`.
 */
export type TourPlacement = "right" | "left" | "bottom" | "top";

export interface TourStep {
  id: string;
  title: string;
  body: string;
  target?: string;
  placement?: TourPlacement;
  fallback?: string;
  fallbackHint?: string;
}

const MENU_HINT = "Open the menu to find it.";

const nav = (id: string, title: string, body: string): TourStep => ({
  id,
  title,
  body,
  target: `nav-${id}`,
  placement: "right",
  fallback: "menu",
  fallbackHint: MENU_HINT,
});

export const TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    title: "Welcome to AlertMe",
    body: "Your stocks, crypto and alerts in one place. This short tour shows you where everything is. It takes about a minute.",
  },
  nav(
    "dashboard",
    "Dashboard",
    "Your overview: net worth across stocks, crypto, gold and forex, how it's split, the biggest movers in your holdings, alerts and news.",
  ),
  nav(
    "desk",
    "Markets",
    "CSE and crypto markets on one screen: live prices, charts, your positions, your watchlist and research on each symbol.",
  ),
  nav(
    "screens",
    "Stock Screens",
    "Filter every CSE stock on valuation, yield and size. Save a screen and get an alert when a new stock matches it.",
  ),
  nav(
    "alerts",
    "Alerts",
    "Set price alerts on CSE stocks, the ASPI and S&P SL20, BTC, SOL and USDT/LKR. You hear about it when a price crosses your line.",
  ),
  nav(
    "algorithms",
    "AI Strategies",
    "Compare the paper-trading bots that run on live Binance data, follow their trades and backtest a strategy.",
  ),
  nav(
    "portfolios",
    "Portfolios",
    "Track your holdings and cash, and record trades and dividends. Switch to the Heatmap view to see every holding by size and today's move.",
  ),
  nav(
    "income-report",
    "Income",
    "Upcoming dividends on what you hold, plus dividends, withholding tax, realized gains and fees for each tax year.",
  ),
  {
    id: "search",
    title: "Search any symbol",
    body: "Type a CSE code or company name to jump straight to its chart and research.",
    target: "search",
    placement: "bottom",
  },
  {
    id: "notifications",
    title: "Notifications",
    body: "Price alerts and holding alerts that have fired show up here, newest first.",
    target: "notifications",
    placement: "bottom",
  },
  {
    id: "assistant",
    title: "Ask AlertMe AI",
    body: "Ask about the market, a stock or your own portfolio, in plain words.",
    target: "assistant",
    placement: "top",
  },
  nav(
    "settings",
    "Preferences",
    "Theme, the morning briefing and currency rates live here, and so does this guide. You can take the tour again any time.",
  ),
  {
    id: "done",
    title: "You're all set",
    body: "That's the tour. Replay it any time from Preferences, under Welcome guide.",
  },
];
