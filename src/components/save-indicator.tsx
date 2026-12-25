import { Check, CircleAlert, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SaveStatus } from "./use-autosave";

const LABELS: Record<SaveStatus, string> = {
  saved: "Saved",
  saving: "Saving…",
  error: "Couldn't save",
  conflict: "Not saved",
  "lost-access": "Not saved",
};

type Props = { status: SaveStatus; message?: string; onRetry: () => void };

export function SaveIndicator({ status, message, onRetry }: Props) {
  const failed = status !== "saved" && status !== "saving";
  const Icon = failed ? CircleAlert : status === "saving" ? LoaderCircle : Check;

  return (
    <span
      role="status"
      className={`flex items-center gap-1.5 text-xs ${failed ? "text-destructive" : "text-muted-foreground"}`}
    >
      <Icon aria-hidden className={`size-3.5 ${status === "saving" ? "animate-spin" : ""}`} />
      {/* On a phone the icon is enough while all is well; failures spell it out. */}
      <span className={failed ? undefined : "sr-only sm:not-sr-only"}>
        {LABELS[status]}
        {status === "error" && message && `: ${message}`}
      </span>
      {status === "error" && (
        <Button variant="outline" size="xs" className="text-foreground" onClick={onRetry}>
          Retry
        </Button>
      )}
    </span>
  );
}
