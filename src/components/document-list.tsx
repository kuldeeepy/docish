"use client";

import { FileText } from "lucide-react";
import Link from "next/link";
import type { DocumentSummary } from "@/lib/types";
import { DeleteDocumentButton } from "./delete-document-button";
import { LinkIcon } from "./link-icon";
import { RoleBadge } from "./role-badge";

// Fixed locale and zone so server and browser render the same text.
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

type Props = {
  heading: string;
  empty: string;
  documents: DocumentSummary[];
  onError: (message?: string) => void;
};

export function DocumentList({ heading, empty, documents, onError }: Props) {
  return (
    <section className="mb-8">
      <h2 className="mb-2 text-sm font-medium">{heading}</h2>
      {documents.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {documents.map((doc) => (
            <li key={doc.id} className="relative flex items-center gap-3 py-2.5 pr-3 pl-10 hover:bg-muted/60">
              <div className="min-w-0 flex-1">
                {/* The ::after stretches the link over the whole row. */}
                <Link
                  href={`/documents/${doc.id}`}
                  className="block truncate text-sm font-medium outline-none after:absolute after:inset-0 after:ring-ring after:ring-inset focus-visible:after:ring-2"
                >
                  <span className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">
                    <LinkIcon>
                      <FileText aria-hidden className="size-4" />
                    </LinkIcon>
                  </span>
                  {doc.title}
                </Link>
                <p className="truncate text-xs text-muted-foreground">
                  {doc.role !== "owner" && `Owned by ${doc.ownerName} · `}
                  Updated {dateFormat.format(new Date(doc.updatedAt))}
                </p>
              </div>
              <RoleBadge role={doc.role} />
              {doc.role === "owner" && <DeleteDocumentButton document={doc} onError={onError} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
