import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bell,
  Bot,
  BriefcaseBusiness,
  CandlestickChart,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { TOUR_STEPS, type TourPlacement, type TourStep } from "./tour-steps";

/** How the guide was closed. "closed" only happens on a replay, which leaves the saved state alone. */
export type TourOutcome = "completed" | "skipped" | "later" | "closed";

interface FeatureTourProps {
  /** "auto" opened by itself on a visit; "replay" opened from Preferences. */
  mode: "auto" | "replay";
  onDone: (outcome: TourOutcome) => void;
  steps?: TourStep[];
}

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Room around the spotlighted element. */
const PAD = 6;
/** Space between the spotlight and the card, where the arrow sits. */
const GAP = 30;
/** Closest the card comes to the window edge. */
const EDGE = 12;
const NARROW = 640;

/** The first visible element marked data-tour="name" (the sidebar exists twice: desktop and phone). */
function findTarget(name?: string): HTMLElement | null {
  if (!name || typeof document === "undefined") return null;
  const els = document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`);
  for (const el of els) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

function resolveTarget(step: TourStep) {
  const el = findTarget(step.target);
  if (el) return { el, fallback: false };
  const fb = findTarget(step.fallback);
  return { el: fb, fallback: !!fb };
}

const clamp = (v: number, min: number, max: number) =>
  Math.min(Math.max(v, min), Math.max(min, max));

const opposite: Record<TourPlacement, TourPlacement> = {
  right: "left",
  left: "right",
  top: "bottom",
  bottom: "top",
};

/** Where the card goes for a spotlight box, flipping sides when the preferred one has no room. */
function placeCard(
  preferred: TourPlacement,
  hole: Box,
  card: { width: number; height: number },
  vw: number,
  vh: number,
) {
  const fits = (p: TourPlacement) => {
    switch (p) {
      case "right":
        return hole.left + hole.width + GAP + card.width + EDGE <= vw;
      case "left":
        return hole.left - GAP - card.width - EDGE >= 0;
      case "bottom":
        return hole.top + hole.height + GAP + card.height + EDGE <= vh;
      case "top":
        return hole.top - GAP - card.height - EDGE >= 0;
    }
  };

  let placement = preferred;
  if (vw < NARROW && (placement === "left" || placement === "right")) {
    placement = hole.top + hole.height / 2 < vh / 2 ? "bottom" : "top";
  }
  if (!fits(placement) && fits(opposite[placement])) placement = opposite[placement];
  if (!fits(placement)) {
    placement = vh - (hole.top + hole.height) > hole.top ? "bottom" : "top";
  }

  const cx = hole.left + hole.width / 2;
  const cy = hole.top + hole.height / 2;
  let top: number;
  let left: number;
  switch (placement) {
    case "right":
      left = hole.left + hole.width + GAP;
      top = clamp(cy - card.height / 2, EDGE, vh - card.height - EDGE);
      break;
    case "left":
      left = hole.left - GAP - card.width;
      top = clamp(cy - card.height / 2, EDGE, vh - card.height - EDGE);
      break;
    case "bottom":
      top = hole.top + hole.height + GAP;
      left = clamp(cx - card.width / 2, EDGE, vw - card.width - EDGE);
      break;
    case "top":
      top = hole.top - GAP - card.height;
      left = clamp(cx - card.width / 2, EDGE, vw - card.width - EDGE);
      break;
  }

  // The arrow sits in the gap, lined up with the target but never past the card's ends.
  const ARROW = 18;
  let arrow: { top: number; left: number };
  if (placement === "right" || placement === "left") {
    const y = clamp(cy, top + 18, top + card.height - 18) - ARROW / 2;
    const inset = (GAP - ARROW) / 2;
    const x = placement === "right" ? hole.left + hole.width + inset : hole.left - ARROW - inset;
    arrow = { top: y, left: x };
  } else {
    const x = clamp(cx, left + 18, left + card.width - 18) - ARROW / 2;
    const inset = (GAP - ARROW) / 2;
    const y = placement === "bottom" ? hole.top + hole.height + inset : hole.top - ARROW - inset;
    arrow = { top: y, left: x };
  }

  return { placement, top, left, arrow };
}

const ARROW_ICON: Record<TourPlacement, typeof ArrowLeft> = {
  right: ArrowLeft,
  left: ArrowRight,
  bottom: ArrowUp,
  top: ArrowDown,
};

/** The arrow nudges toward its target. */
const NUDGE: Record<TourPlacement, CSSProperties> = {
  right: { "--tour-nudge-x": "-5px", "--tour-nudge-y": "0px" } as CSSProperties,
  left: { "--tour-nudge-x": "5px", "--tour-nudge-y": "0px" } as CSSProperties,
  bottom: { "--tour-nudge-x": "0px", "--tour-nudge-y": "-5px" } as CSSProperties,
  top: { "--tour-nudge-x": "0px", "--tour-nudge-y": "5px" } as CSSProperties,
};

function WelcomeArt() {
  const items = [
    { icon: CandlestickChart, label: "Markets" },
    { icon: Bell, label: "Alerts" },
    { icon: BriefcaseBusiness, label: "Portfolios" },
    { icon: Bot, label: "AI" },
  ];
  return (
    <div className="mb-5 grid grid-cols-4 gap-px border border-hairline bg-hairline">
      {items.map(({ icon: Icon, label }, i) => (
        <div
          key={label}
          className="tour-rise flex flex-col items-center gap-1.5 bg-card px-2 py-3"
          style={{ animationDelay: `${120 + i * 90}ms` }}
        >
          <Icon className="size-5 text-foreground" aria-hidden />
          <span className="label-caps">{label}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * A step-by-step guide over the real page: a spotlight on each feature, a card that explains it and
 * an arrow that points at it. Respects prefers-reduced-motion (no movement, just the highlight).
 */
export function FeatureTour({ mode, onDone, steps = TOUR_STEPS }: FeatureTourProps) {
  const [index, setIndex] = useState(0);
  const [hole, setHole] = useState<Box | null>(null);
  const [usedFallback, setUsedFallback] = useState(false);
  const [cardSize, setCardSize] = useState({ width: 360, height: 220 });
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });
  const cardRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);

  const step = steps[index];
  const isFirst = index === 0;
  const isLast = index === steps.length - 1;
  // Count the feature stops only; the welcome and closing cards aren't numbered.
  const stops = steps.filter((s) => s.target).length;
  const stopNumber = steps.slice(0, index + 1).filter((s) => s.target).length;

  const measure = useCallback(() => {
    setViewport({ width: window.innerWidth, height: window.innerHeight });
    const { el, fallback } = resolveTarget(step);
    setUsedFallback(fallback);
    if (!el) {
      setHole(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setHole({
      top: r.top - PAD,
      left: r.left - PAD,
      width: r.width + PAD * 2,
      height: r.height + PAD * 2,
    });
  }, [step]);

  // Bring the target into view (the sidebar list scrolls), then measure, and again once layout settles.
  useLayoutEffect(() => {
    const { el } = resolveTarget(step);
    el?.scrollIntoView({ block: "nearest", inline: "nearest" });
    measure();
    const t = window.setTimeout(measure, 320);
    return () => window.clearTimeout(t);
  }, [step, measure]);

  useEffect(() => {
    let frame = 0;
    const onChange = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    window.addEventListener("resize", onChange);
    window.addEventListener("scroll", onChange, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onChange);
      window.removeEventListener("scroll", onChange, true);
    };
  }, [measure]);

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const update = () => setCardSize({ width: el.offsetWidth, height: el.offsetHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keyboard focus follows the step so Enter moves on and screen readers read the new card.
  useEffect(() => {
    primaryRef.current?.focus({ preventScroll: true });
  }, [index]);

  const next = useCallback(() => {
    if (isLast) onDone("completed");
    else setIndex((i) => i + 1);
  }, [isLast, onDone]);
  const back = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);
  const dismiss = useCallback(() => onDone(mode === "auto" ? "later" : "closed"), [mode, onDone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        dismiss();
      } else if (e.key === "ArrowRight") {
        next();
      } else if (e.key === "ArrowLeft") {
        back();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dismiss, next, back]);

  const centred = !hole;
  const narrow = viewport.width < NARROW;
  const pos = hole
    ? placeCard(step.placement ?? "bottom", hole, cardSize, viewport.width, viewport.height)
    : null;
  const ArrowIcon = pos ? ARROW_ICON[pos.placement] : null;

  const cardStyle: CSSProperties = pos
    ? { top: pos.top, left: pos.left, width: narrow ? viewport.width - EDGE * 2 : undefined }
    : {
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        width: narrow ? viewport.width - EDGE * 2 : undefined,
      };

  const titleId = `tour-title-${step.id}`;

  return createPortal(
    <div className="fixed inset-0 z-[100]" data-testid="feature-tour">
      {/* Catches clicks so the page underneath can't be used mid-tour. */}
      <div className="absolute inset-0" aria-hidden />

      {/* Dimmed page with a hole over the feature (or fully dimmed for the centred cards). */}
      {hole ? (
        <>
          <div
            aria-hidden
            className="tour-spotlight pointer-events-none absolute motion-safe:transition-all motion-safe:duration-300 motion-safe:ease-out"
            style={{ top: hole.top, left: hole.left, width: hole.width, height: hole.height }}
          />
          <div
            aria-hidden
            className="tour-pulse pointer-events-none absolute border-2 border-primary"
            key={`pulse-${index}`}
            style={{ top: hole.top, left: hole.left, width: hole.width, height: hole.height }}
          />
        </>
      ) : (
        <div aria-hidden className="tour-dim absolute inset-0" />
      )}

      {pos && ArrowIcon && (
        <div
          aria-hidden
          key={`arrow-${index}`}
          className="tour-arrow pointer-events-none absolute grid size-[18px] place-items-center text-primary-foreground"
          style={{ top: pos.arrow.top, left: pos.arrow.left, ...NUDGE[pos.placement] }}
        >
          <span className="grid size-[18px] place-items-center bg-primary">
            <ArrowIcon className="size-3.5" strokeWidth={2.5} />
          </span>
        </div>
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={`tour-body-${step.id}`}
        className={cn(
          "absolute border border-hairline bg-card text-card-foreground shadow-card outline-none",
          "motion-safe:transition-[top,left] motion-safe:duration-300 motion-safe:ease-out",
          centred ? "w-[400px] p-6" : "w-[340px] p-5",
        )}
        style={cardStyle}
      >
        <div key={step.id} className="tour-card-in">
          <div className="mb-3 flex items-center justify-between gap-3">
            <span className="label-caps">
              {step.target
                ? `Feature ${stopNumber} of ${stops}`
                : isFirst
                  ? "Welcome guide"
                  : "Done"}
            </span>
            <button
              type="button"
              onClick={dismiss}
              aria-label={mode === "auto" ? "Close and show later" : "Close the guide"}
              title={mode === "auto" ? "Show later" : "Close"}
              className="-mr-1 grid size-7 cursor-pointer place-items-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>

          {isFirst && <WelcomeArt />}

          <h2 id={titleId} className="font-display text-lg font-bold leading-tight">
            {step.title}
          </h2>
          <p
            id={`tour-body-${step.id}`}
            className="mt-2 text-sm leading-relaxed text-muted-foreground"
          >
            {step.body}
            {usedFallback && step.fallbackHint ? ` ${step.fallbackHint}` : ""}
          </p>

          {/* Progress */}
          <div className="mt-5 flex gap-1" aria-hidden>
            {steps.map((s, i) => (
              <span
                key={s.id}
                className={cn(
                  "h-1 flex-1 motion-safe:transition-colors motion-safe:duration-300",
                  i <= index ? "bg-primary" : "bg-muted",
                )}
              />
            ))}
          </div>

          {isFirst ? (
            <div className="mt-5 flex flex-col gap-2">
              <button
                ref={primaryRef}
                type="button"
                onClick={next}
                className="h-10 cursor-pointer bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Start the tour
              </button>
              {mode === "auto" ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onDone("later")}
                    className="h-9 cursor-pointer border border-hairline px-3 text-xs font-medium transition-colors hover:bg-secondary"
                  >
                    Show me later
                  </button>
                  <button
                    type="button"
                    onClick={() => onDone("skipped")}
                    className="h-9 cursor-pointer border border-hairline px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  >
                    Skip the tour
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onDone("closed")}
                  className="h-9 cursor-pointer border border-hairline px-3 text-xs font-medium transition-colors hover:bg-secondary"
                >
                  Close
                </button>
              )}
            </div>
          ) : (
            <div className="mt-5 flex items-center justify-between gap-2">
              {isLast ? (
                <span />
              ) : (
                <button
                  type="button"
                  onClick={() => onDone(mode === "auto" ? "skipped" : "closed")}
                  className="cursor-pointer text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  {mode === "auto" ? "Skip tour" : "End tour"}
                </button>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={back}
                  className="h-9 cursor-pointer border border-hairline px-3 text-xs font-medium transition-colors hover:bg-secondary"
                >
                  Back
                </button>
                <button
                  ref={primaryRef}
                  type="button"
                  onClick={next}
                  className="h-9 cursor-pointer bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  {isLast ? "Finish" : "Next"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
