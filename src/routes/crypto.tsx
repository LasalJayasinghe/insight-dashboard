import { createFileRoute, redirect } from "@tanstack/react-router";

/** The Crypto page is now the crypto side of Markets; old links and bookmarks land there. */
export const Route = createFileRoute("/crypto")({
  beforeLoad: () => {
    throw redirect({ to: "/desk", search: { market: "crypto" } });
  },
});
