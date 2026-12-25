"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Spinner } from "@/components/ui/spinner";
import { api, errorMessage } from "@/lib/api-client";
import type { DocumentDetail, User } from "@/lib/types";
import { DocumentEditor } from "./document-editor";
import { takeDraft, waitForSave, type Draft } from "./use-autosave";

type Props = { documentId: string; currentUser: User; users: User[] };

// Back/forward navigation reuses the page Next.js rendered earlier. Editing that
// stale copy would conflict with our own saves, so always fetch before editing.
export function DocumentLoader({ documentId, currentUser, users }: Props) {
  const [loaded, setLoaded] = useState<{ document: DocumentDetail; draft?: Draft }>();
  const [error, setError] = useState<string>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    waitForSave(documentId)
      .then(() => api.getDocument(documentId))
      .then(({ document }) => {
        if (!cancelled) setLoaded({ document, draft: takeDraft(documentId) });
      })
      .catch((cause) => !cancelled && setError(errorMessage(cause)));
    return () => {
      cancelled = true;
    };
  }, [documentId, attempt]);

  // Not a page reload: that would throw away an unsaved draft.
  function retry() {
    setError(undefined);
    setAttempt(attempt + 1);
  }

  if (error) {
    return (
      <p role="alert" className="p-8 text-center text-sm text-destructive">
        {error}{" "}
        <button type="button" className="underline underline-offset-4" onClick={retry}>
          Try again
        </button>{" "}
        or{" "}
        <Link href="/" className="underline underline-offset-4">
          go to your documents
        </Link>
        .
      </p>
    );
  }
  if (!loaded) {
    return (
      <p role="status" className="flex h-dvh items-center justify-center gap-2 text-sm text-muted-foreground">
        <Spinner /> Loading document…
      </p>
    );
  }
  return <DocumentEditor {...loaded} currentUser={currentUser} users={users} />;
}
