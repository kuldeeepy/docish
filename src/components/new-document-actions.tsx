"use client";

import { Plus, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { api, errorMessage } from "@/lib/api-client";
import { IMPORT_EXTENSIONS, MAX_IMPORT_BYTES, type DocumentDetail } from "@/lib/types";

const MAX_IMPORT_LABEL = `${MAX_IMPORT_BYTES / (1024 * 1024)} MB`;

export function NewDocumentActions({ onError }: { onError: (message?: string) => void }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"create" | "import">();

  async function createAndOpen(
    action: "create" | "import",
    create: () => Promise<{ document: DocumentDetail }>,
  ) {
    setBusy(action); // stays set until the new document opens
    onError(undefined);
    try {
      const { document } = await create();
      router.push(`/documents/${document.id}`);
    } catch (cause) {
      onError(errorMessage(cause));
      setBusy(undefined);
    }
  }

  function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset so choosing the same file again still fires a change event.
    event.target.value = "";
    if (!file) return;

    // Checked here for a quick answer; the server enforces both rules.
    const name = file.name.toLowerCase();
    if (!IMPORT_EXTENSIONS.some((extension) => name.endsWith(extension))) {
      return onError(`Only ${IMPORT_EXTENSIONS.join(", ")} files can be imported.`);
    }
    if (file.size > MAX_IMPORT_BYTES) return onError(`That file is larger than ${MAX_IMPORT_LABEL}.`);

    void createAndOpen("import", () => api.importDocument(file));
  }

  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Documents</h1>
        <p className="text-xs text-muted-foreground">
          Import {IMPORT_EXTENSIONS.join(", ")} up to {MAX_IMPORT_LABEL}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" disabled={!!busy} onClick={() => fileInput.current?.click()}>
          {busy === "import" ? <Spinner /> : <Upload />} Import file
        </Button>
        <Button disabled={!!busy} onClick={() => void createAndOpen("create", () => api.createDocument())}>
          {busy === "create" ? <Spinner /> : <Plus />} New document
        </Button>
      </div>
      <input ref={fileInput} type="file" accept={IMPORT_EXTENSIONS.join(",")} onChange={importFile} hidden />
    </div>
  );
}
