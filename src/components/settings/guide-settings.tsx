import { useState } from "react";
import { format } from "date-fns";
import { Compass, PlayCircle } from "lucide-react";
import { toast } from "sonner";
import { Bento, Cell, CellLabel } from "@/components/ui/panel";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { useGuide } from "@/components/guide/guide-provider";
import type { GuideState } from "@/services/guide-service";

function describe(state: GuideState | undefined) {
  if (!state) return "";
  if (state.status === "completed" && state.completedAt)
    return `You finished the guide on ${format(new Date(state.completedAt), "d MMM yyyy")}.`;
  switch (state.status) {
    case "completed":
      return "You've finished the guide.";
    case "skipped":
      return "You skipped the guide.";
    case "later":
      return "You chose to see the guide later.";
    default:
      return "You haven't taken the guide yet.";
  }
}

/** Preferences → Welcome guide: whether it opens by itself, and a button to take it again. */
export function GuideSettingsPanel({ index }: { index?: string }) {
  const { state, replay, save } = useGuide();
  const [saving, setSaving] = useState(false);

  const toggle = async (show: boolean) => {
    setSaving(true);
    try {
      await save({ showOnStart: show });
      toast.success(
        show ? "The guide will open on your next visit" : "The guide won't open by itself",
      );
    } catch {
      toast.error("Couldn't save the guide setting");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Bento className="grid-cols-1">
      <Cell data-tour="guide-settings">
        <CellLabel index={index}>
          <span className="flex items-center gap-2">
            <Compass className="size-4 text-primary" />
            Welcome guide
          </span>
        </CellLabel>
        <div className="mt-4 flex items-center justify-between gap-6">
          <div>
            <p className="font-display text-sm font-semibold">Show the welcome guide</p>
            <p className="text-xs text-muted-foreground">
              Opens the feature tour on your next visit. It turns off once you finish or skip it.
            </p>
          </div>
          <Switch
            checked={state?.showOnStart ?? false}
            disabled={!state || saving}
            onCheckedChange={(v) => void toggle(v)}
            aria-label="Show the welcome guide"
          />
        </div>
      </Cell>
      <Cell className="flex flex-wrap items-center justify-between gap-3 py-3">
        <p className="text-[11px] text-muted-foreground">{describe(state)}</p>
        <Button variant="outline" size="sm" className="gap-2 text-xs" onClick={replay}>
          <PlayCircle className="size-3.5" />
          Take the tour again
        </Button>
      </Cell>
    </Bento>
  );
}
