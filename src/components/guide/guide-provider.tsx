import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { guideService, type GuideState, type GuideUpdate } from "@/services/guide-service";
import { SESSION_CHANGED_EVENT } from "@/lib/auth";
import { FeatureTour, type TourOutcome } from "./feature-tour";

export const GUIDE_QUERY_KEY = ["guide"] as const;

/** "Show later" hides the guide for the rest of this browser session; the next visit shows it again. */
const LATER_KEY = "alertme:guide-later";
/** Wait for the page to draw before pointing at things on it. */
const AUTO_OPEN_DELAY_MS = 900;

/**
 * Every page renders its own AppShell, so this provider mounts again on each navigation. This flag
 * keeps the guide from opening a second time in the same page load once it has been shown.
 */
let autoShownThisLoad = false;

// Signing out and in (perhaps as someone else) starts afresh: their own saved state decides.
if (typeof window !== "undefined") {
  window.addEventListener(SESSION_CHANGED_EVENT, () => {
    autoShownThisLoad = false;
    sessionStorage.removeItem(LATER_KEY);
  });
}

interface GuideContextValue {
  /** Saved state, or undefined while loading (or if the API is unreachable). */
  state: GuideState | undefined;
  /** Open the guide by hand (Preferences). */
  replay: () => void;
  /** Save a change to the guide state; resolves to the saved state. */
  save: (update: GuideUpdate) => Promise<GuideState>;
}

const GuideContext = createContext<GuideContextValue | null>(null);

export function useGuide() {
  const ctx = useContext(GuideContext);
  if (!ctx) throw new Error("useGuide must be used inside GuideProvider (AppShell)");
  return ctx;
}

export function GuideProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [openMode, setOpenMode] = useState<"auto" | "replay" | null>(null);

  const guideQ = useQuery({
    queryKey: GUIDE_QUERY_KEY,
    queryFn: () => guideService.get(),
    staleTime: Infinity,
    retry: false,
  });

  const save = useCallback(
    async (update: GuideUpdate) => {
      const next = await guideService.update(update);
      queryClient.setQueryData(GUIDE_QUERY_KEY, next);
      return next;
    },
    [queryClient],
  );

  // Open by itself once per visit while the saved state says so and "Show later" wasn't chosen
  // in this session. If the API can't be reached the guide stays closed rather than nagging.
  useEffect(() => {
    if (!guideQ.data?.shouldShow || autoShownThisLoad) return;
    if (sessionStorage.getItem(LATER_KEY)) return;
    const t = window.setTimeout(() => {
      autoShownThisLoad = true;
      setOpenMode("auto");
    }, AUTO_OPEN_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [guideQ.data?.shouldShow]);

  const replay = useCallback(() => {
    autoShownThisLoad = true;
    setOpenMode("replay");
  }, []);

  const handleDone = useCallback(
    (outcome: TourOutcome) => {
      setOpenMode(null);
      if (outcome === "closed") return;
      if (outcome === "later") sessionStorage.setItem(LATER_KEY, "1");
      else sessionStorage.removeItem(LATER_KEY);

      // Close at once; the choice is saved in the background. Optimistic so the guide can't reopen
      // on the next page while the request is in flight.
      const prev = queryClient.getQueryData<GuideState>(GUIDE_QUERY_KEY);
      if (prev) {
        queryClient.setQueryData<GuideState>(GUIDE_QUERY_KEY, {
          ...prev,
          status: outcome,
          showOnStart: outcome === "later",
          shouldShow: outcome === "later",
        });
      }
      save({ status: outcome }).catch(() => {
        // Not saved: the guide may open again next visit, which is the safe way to be wrong.
      });
    },
    [queryClient, save],
  );

  const value = useMemo(() => ({ state: guideQ.data, replay, save }), [guideQ.data, replay, save]);

  return (
    <GuideContext.Provider value={value}>
      {children}
      {openMode && <FeatureTour mode={openMode} onDone={handleDone} />}
    </GuideContext.Provider>
  );
}
