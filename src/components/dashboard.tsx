"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { DocumentSummary, User } from "@/lib/types";
import { AccountMenu } from "./account-menu";
import { DocumentList } from "./document-list";
import { NewDocumentActions } from "./new-document-actions";
import { ThemeToggle } from "./theme-toggle";

type Props = { user: User; documents: DocumentSummary[] };

export function Dashboard({ user, documents }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const mine = documents.filter((doc) => doc.role === "owner");
  const shared = documents.filter((doc) => doc.role !== "owner");

  // Browser "back" shows a cached list; refresh so new titles appear.
  useEffect(() => router.refresh(), [router]);

  return (
    <>
      <header className="flex h-12 items-center gap-2 border-b px-4">
        <span className="mr-auto text-sm font-semibold tracking-tight">Docish</span>
        <ThemeToggle />
        <AccountMenu user={user} onError={setError} />
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 py-8">
        <NewDocumentActions onError={setError} />
        {error && (
          <p role="alert" className="mb-4 rounded-lg border border-destructive/50 p-3 text-sm text-destructive">
            {error}
          </p>
        )}

        <DocumentList
          heading="My documents"
          empty="You have no documents yet. Create one or import a file."
          documents={mine}
          onError={setError}
        />
        <DocumentList
          heading="Shared with me"
          empty="Nothing has been shared with you yet."
          documents={shared}
          onError={setError}
        />
      </main>
    </>
  );
}
