"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { documentExtensions } from "@/lib/editor-extensions";
import { canEdit, MAX_TITLE_LENGTH, type DocumentDetail, type User } from "@/lib/types";
import { EditorToolbar } from "./editor-toolbar";
import { RoleBadge } from "./role-badge";
import { LinkIcon } from "./link-icon";
import { SaveIndicator } from "./save-indicator";
import { SaveProblemBanner } from "./save-problem-banner";
import { ShareDialog } from "./share-dialog";
import { ThemeToggle } from "./theme-toggle";
import { useAutosave, type Draft } from "./use-autosave";

const UNTITLED = "Untitled document";

type Props = {
  document: DocumentDetail;
  /** Edits from an earlier visit that never got saved. */
  draft?: Draft;
  currentUser: User;
  users: User[];
};

export function DocumentEditor({ document, draft, currentUser, users }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState(draft?.changes.title ?? document.title);
  const { status, message, saver } = useAutosave(document.id, document.version, draft);
  const editable = canEdit(document.role) && status !== "lost-access";

  const editor = useEditor({
    extensions: documentExtensions,
    content: draft?.changes.content?.toJSON() ?? document.content,
    editable,
    immediatelyRender: false,
    editorProps: { attributes: { class: "editor-content", "aria-label": "Document content" } },
    onUpdate: ({ editor }) => {
      // A viewer's click can still produce a transaction; it must never be saved.
      if (canEdit(document.role)) saver.edit({ content: editor.state.doc });
    },
  });

  useEffect(() => {
    // `false`: changing editability is not a content edit and must not trigger a save.
    editor?.setEditable(editable, false);
  }, [editor, editable]);

  function rename(value: string) {
    setTitle(value);
    saver.edit({ title: value.trim() || UNTITLED });
  }

  // In-app navigation doesn't fire beforeunload, so save before leaving.
  async function leave() {
    if (!saver.isBlocked()) await saver.flush();
    if (saver.hasUnsaved()) {
      if (!window.confirm("Your latest changes are not saved. Leave anyway?")) return;
      saver.discard();
    }
    router.push("/");
  }

  return (
    <>
      <div className="sticky top-0 z-10 border-b bg-background">
        <header className="flex min-h-12 flex-wrap items-center gap-2 px-2 py-1.5 sm:px-4">
          <Button asChild variant="ghost" size="icon">
            <Link
              href="/"
              aria-label="All documents"
              onNavigate={(event) => {
                if (!saver.hasUnsaved()) return;
                event.preventDefault();
                void leave();
              }}
            >
              <LinkIcon>
                <ArrowLeft />
              </LinkIcon>
            </Link>
          </Button>
          {canEdit(document.role) ? (
            <>
              <h1 className="sr-only">{title}</h1>
              <div className="min-w-0 flex-1 basis-32">
                <Input
                  aria-label="Document title"
                  className="field-sizing-content w-auto max-w-full min-w-[min(10rem,100%)] truncate pr-6 border-transparent font-medium enabled:hover:border-input disabled:cursor-default disabled:bg-transparent disabled:opacity-100 dark:bg-transparent dark:disabled:bg-transparent"
                  value={title}
                  // Sets the width in browsers without field-sizing.
                  size={title.length + 1}
                  maxLength={MAX_TITLE_LENGTH}
                  disabled={!editable}
                  onChange={(event) => rename(event.target.value)}
                  onBlur={() => !title.trim() && setTitle(UNTITLED)}
                />
              </div>
              <SaveIndicator status={status} message={message} onRetry={() => void saver.flush()} />
            </>
          ) : (
            <>
              <h1 className="min-w-0 flex-1 basis-32 truncate px-2 text-sm font-medium">{title}</h1>
              <span className="text-xs text-muted-foreground">View only</span>
            </>
          )}
          {document.role === "owner" ? (
            <ShareDialog documentId={document.id} currentUser={currentUser} users={users} />
          ) : (
            <RoleBadge role={document.role} />
          )}
          <ThemeToggle />
        </header>
        {editable && editor && <EditorToolbar editor={editor} />}
      </div>

      <main className="mx-auto w-full max-w-[752px] px-4 py-4 sm:py-8">
        <SaveProblemBanner status={status} message={message} title={title} editor={editor} saver={saver} />
        {document.role !== "owner" && (
          <p className="text-xs text-muted-foreground">Owned by {document.ownerName}</p>
        )}
        <EditorContent editor={editor} />
      </main>
    </>
  );
}
