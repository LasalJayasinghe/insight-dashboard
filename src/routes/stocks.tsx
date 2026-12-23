import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

const stocksSearchSchema = z.object({
  symbol: z.string().optional(),
});

/** The Stocks page is now the CSE side of Markets; old links and bookmarks land there. */
export const Route = createFileRoute("/stocks")({
  validateSearch: (search) => stocksSearchSchema.parse(search),
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/desk", search: { market: "cse", symbol: search.symbol } });
  },
});
