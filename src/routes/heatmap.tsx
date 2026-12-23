import { createFileRoute, redirect } from "@tanstack/react-router";

/** The heatmap is now a view of the Portfolios page; old links and bookmarks land there. */
export const Route = createFileRoute("/heatmap")({
  beforeLoad: () => {
    throw redirect({ to: "/portfolios", search: { view: "heatmap" } });
  },
});
