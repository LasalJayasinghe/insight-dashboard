// Settings for the morning portfolio briefing: on/off, Colombo send time, channels, and a preview.
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Sunrise, Send, Eye } from "lucide-react";
import { toast } from "sonner";
import { Bento, Cell, CellLabel } from "@/components/ui/panel";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { apiErrorMessage } from "@/lib/api-error";
import { briefingService, type BriefingSettings } from "@/services/briefing-service";

const settingsKey = ["briefing", "settings"] as const;

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-6 py-2">
      <div>
        <p className="font-display text-sm font-semibold">{label}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} aria-label={label} />
    </div>
  );
}

export function BriefingSettingsPanel({ index }: { index: string }) {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: settingsKey, queryFn: briefingService.getSettings });
  const [form, setForm] = useState<BriefingSettings | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (q.data) setForm(q.data);
  }, [q.data]);

  const save = useMutation({
    mutationFn: briefingService.saveSettings,
    onSuccess: (saved) => {
      queryClient.setQueryData(settingsKey, saved);
      toast.success(saved.enabled ? `Briefing on, daily at ${saved.sendAt}` : "Briefing off");
    },
    onError: (e) => toast.error(apiErrorMessage(e, "Couldn't save the briefing settings")),
  });

  const showPreview = useMutation({
    mutationFn: briefingService.preview,
    onSuccess: (p) => setPreview(p.text),
    onError: (e) => toast.error(apiErrorMessage(e, "Couldn't build the preview")),
  });

  const sendTest = useMutation({
    mutationFn: briefingService.sendTest,
    onSuccess: (message) => toast.success(message),
    onError: (e) => toast.error(apiErrorMessage(e, "Couldn't send the test briefing")),
  });

  const set = <K extends keyof BriefingSettings>(key: K, value: BriefingSettings[K]) =>
    setForm((f) => (f ? { ...f, [key]: value } : f));

  const dirty = !!form && !!q.data && JSON.stringify(form) !== JSON.stringify(q.data);
  const off = !form?.enabled;

  return (
    <Bento className="grid-cols-1">
      <Cell>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <CellLabel index={index}>
              <span className="flex items-center gap-2">
                <Sunrise className="size-4 text-primary" />
                Morning briefing
              </span>
            </CellLabel>
            <p className="mt-2 text-xs text-muted-foreground">
              A daily summary of your holdings: net worth, biggest moves, dividends coming up and
              news.
            </p>
          </div>
          {form && (
            <Switch
              checked={form.enabled}
              onCheckedChange={(v) => set("enabled", v)}
              aria-label="Turn the morning briefing on or off"
            />
          )}
        </div>

        {q.isPending || !form ? (
          <div className="mt-4 space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : q.isError ? (
          <p className="mt-4 text-sm text-destructive">
            {apiErrorMessage(q.error, "Couldn't load the briefing settings")}
          </p>
        ) : (
          <div className={off ? "mt-4 opacity-60" : "mt-4"}>
            <div className="flex items-center justify-between gap-6 py-2">
              <div>
                <p className="font-display text-sm font-semibold">Send at</p>
                <p className="text-xs text-muted-foreground">
                  Colombo time. The CSE opens at 09:30.
                </p>
              </div>
              <Input
                type="time"
                aria-label="Send time"
                value={form.sendAt}
                onChange={(e) => set("sendAt", e.target.value)}
                disabled={off}
                className="h-8 w-28"
              />
            </div>
            <ToggleRow
              label="Weekdays only"
              hint="Skip Saturdays and Sundays."
              checked={form.weekdaysOnly}
              onChange={(v) => set("weekdaysOnly", v)}
              disabled={off}
            />
            <ToggleRow
              label="Telegram"
              hint={
                form.telegramLinked
                  ? "The full briefing, in your linked Telegram chat."
                  : "Link Telegram in your profile to get the full briefing there."
              }
              checked={form.viaTelegram}
              onChange={(v) => set("viaTelegram", v)}
              disabled={off}
            />
            <ToggleRow
              label="Push"
              hint="A one-line summary on the mobile app."
              checked={form.viaPush}
              onChange={(v) => set("viaPush", v)}
              disabled={off}
            />
            {!form.telegramLinked && form.viaTelegram && (
              <p className="text-[11px] text-muted-foreground">
                No Telegram chat is linked yet.{" "}
                <Link to="/profile" className="underline">
                  Open your profile
                </Link>
              </p>
            )}
          </div>
        )}
      </Cell>

      <Cell className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-2 text-xs"
            onClick={() => showPreview.mutate()}
            disabled={showPreview.isPending}
          >
            <Eye className="size-3.5" /> Preview today's
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-2 text-xs"
            onClick={() => sendTest.mutate()}
            disabled={sendTest.isPending || dirty}
            title={dirty ? "Save first; the test uses your saved channels." : undefined}
          >
            <Send className="size-3.5" /> Send me a test
          </Button>
        </div>
        <div className="flex gap-2">
          {dirty && (
            <Button variant="ghost" size="sm" onClick={() => q.data && setForm(q.data)}>
              Reset
            </Button>
          )}
          <Button
            size="sm"
            onClick={() => form && save.mutate(form)}
            disabled={!dirty || save.isPending}
          >
            {save.isPending ? "Saving…" : "Save"}
          </Button>
        </div>
      </Cell>

      {preview && (
        <Cell>
          <CellLabel>Preview</CellLabel>
          <pre className="mt-3 whitespace-pre-wrap font-mono text-xs leading-relaxed">
            {preview}
          </pre>
        </Cell>
      )}
    </Bento>
  );
}
