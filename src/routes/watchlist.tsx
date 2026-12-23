import { createFileRoute, redirect } from "@tanstack/react-router";

/** The watchlist now lives in the Watchlist tab of Markets; old links and bookmarks land there. */
export const Route = createFileRoute("/watchlist")({
  beforeLoad: () => {
    throw redirect({ to: "/desk", search: { tab: "watchlist" } });
  },
});
