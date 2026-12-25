"use client";

import type { Editor } from "@tiptap/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api-client";
import { MAX_TITLE_LENGTH } from "@/lib/types";
import type { useAutosave } from "./use-autosave";

type Props = Pick<ReturnType<typeof useAutosave>, "status" | "message" | "saver"> & {
  title: string;
  editor: Editor | null;
};

// Shown when autosave has stopped for good and the user has to choose.
export function SaveProblemBanner({ status, message, saver, title, editor }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  if (status !== "conflict" && status !== "lost-access") return null;

  async function saveCopy() {
    if (!editor) return;
    setBusy(true);
    setError(undefined);
    try {
      const { document } = await api.createDocument({
        title: `${title.trim() || "Untitled document"} (copy)`.slice(0, MAX_TITLE_LENGTH),
        content: editor.getJSON(),
      });
      saver.discard();
      router.push(`/documents/${document.id}`);
    } catch (cause) {
      setError(errorMessage(cause));
      setBusy(false);
    }
  }

  function loadLatest() {
    saver.discard();
    window.location.reload();
  }

  return (
    <div role="alert" className="mb-4 flex gap-3 rounded-lg border border-destructive/50 p-3 text-sm">
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
      <div>
        <p className="mb-2">
          {status === "conflict"
            ? "Someone else saved changes to this document, so yours were not saved."
            : `Your access to this document changed, so your latest edits were not saved. ${message ?? ""}`}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={saveCopy} disabled={busy}>
            Save my version as a copy
          </Button>
          <Button size="sm" variant="outline" onClick={loadLatest} disabled={busy}>
            {status === "conflict" ? "Load latest version" : "Reload"}
          </Button>
        </div>
        {error && <p className="mt-2 text-destructive">{error}</p>}
      </div>
    </div>
  );
}
