"use client";

import type { Node } from "@tiptap/pm/model";
import { useEffect, useState, useSyncExternalStore } from "react";
import { api, ApiError, errorMessage } from "@/lib/api-client";

const DEBOUNCE_MS = 800;

export type SaveStatus = "saved" | "saving" | "error" | "conflict" | "lost-access";
type SaveState = { status: SaveStatus; message?: string };
// The editor's immutable document is kept as is and only serialised when sent.
type Changes = { title?: string; content?: Node };
/** Edits that never reached the server, and the version they were based on. */
export type Draft = { changes: Changes; version: number };

// Saves can outlive the editor that started them (the user navigated away).
const runningSaves = new Map<string, Promise<void>>();

export function waitForSave(documentId: string): Promise<void> {
  return runningSaves.get(documentId) ?? Promise.resolve();
}

// The browser's Back button can't be intercepted, so edits that couldn't be
// saved are kept here and restored when the document is opened again.
const drafts = new Map<string, Draft>();

export function takeDraft(documentId: string): Draft | undefined {
  const draft = drafts.get(documentId);
  drafts.delete(documentId);
  return draft;
}

// Lives outside React state so that a save running across renders, or after
// unmount, always sees the latest edits and version.
export class Autosaver {
  private changes: Changes = {};
  private running: Promise<void> | null = null;
  private timer?: ReturnType<typeof setTimeout>;
  private listeners = new Set<() => void>();
  private state: SaveState = { status: "saved" };
  private open = false;

  constructor(
    private documentId: string,
    private version: number,
    draft?: Draft,
  ) {
    if (!draft) return;
    // Keeping the draft's own version means that if someone else saved in the
    // meantime, the user gets the usual conflict choice.
    this.version = draft.version;
    this.changes = draft.changes;
    this.state = { status: "saving" };
  }

  /** The editor is on screen: sends any restored draft. */
  start = () => {
    this.open = true;
    void this.flush();
  };

  /** The editor is gone: saves what it can and keeps the rest as a draft. */
  stop = async () => {
    this.open = false;
    await this.flush();
    if (!this.open && this.hasChanges()) {
      drafts.set(this.documentId, { changes: this.changes, version: this.version });
    }
  };

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  getState = () => this.state;

  hasUnsaved = () => this.running !== null || this.hasChanges();

  /** True once retrying can't help and only the user can decide what to do. */
  isBlocked = () => this.state.status === "conflict" || this.state.status === "lost-access";

  edit = (change: Changes) => {
    // Recorded even when blocked, so the unsaved-changes warning stays on.
    Object.assign(this.changes, change);
    if (this.isBlocked()) return;
    this.setState({ status: "saving" });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), DEBOUNCE_MS);
  };

  /** Saves now. Only one request runs at a time; later edits are sent after it. */
  flush = (): Promise<void> => {
    clearTimeout(this.timer);
    if (this.running) return this.running;
    if (this.isBlocked() || !this.hasChanges()) return Promise.resolve();

    this.running = this.sendAll().finally(() => {
      this.running = null;
      runningSaves.delete(this.documentId);
    });
    runningSaves.set(this.documentId, this.running);
    return this.running;
  };

  /** Forgets unsaved edits: the user chose to drop them or saved them elsewhere. */
  discard = () => {
    clearTimeout(this.timer);
    this.changes = {};
  };

  private hasChanges() {
    return this.changes.title !== undefined || this.changes.content !== undefined;
  }

  private async sendAll() {
    while (this.hasChanges()) {
      const { title, content } = this.changes;
      this.changes = {};
      this.setState({ status: "saving" });
      try {
        const { document } = await api.updateDocument(this.documentId, {
          title,
          ...(content && { content: content.toJSON(), baseVersion: this.version }),
        });
        // A title-only reply may carry a version bumped by someone else. Adopting
        // it would let our next content save silently overwrite their work.
        if (content) this.version = document.version;
      } catch (error) {
        // Put the edits back, letting anything typed meanwhile win.
        this.changes = { title, content, ...this.changes };
        this.fail(error);
        return;
      }
    }
    this.setState({ status: "saved" });
  }

  private fail(error: unknown) {
    const code = error instanceof ApiError ? error.code : "internal";
    let status: SaveStatus = "error";
    if (code === "version_conflict") status = "conflict";
    if (code === "forbidden" || code === "not_found") status = "lost-access";
    this.setState({ status, message: errorMessage(error) });
  }

  private setState(state: SaveState) {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }
}

export function useAutosave(documentId: string, initialVersion: number, draft?: Draft) {
  const [saver] = useState(() => new Autosaver(documentId, initialVersion, draft));
  const state = useSyncExternalStore(saver.subscribe, saver.getState, saver.getState);

  useEffect(() => {
    saver.start();
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void saver.flush();
      }
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (saver.hasUnsaved()) event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("beforeunload", onBeforeUnload);
      void saver.stop();
    };
  }, [saver]);

  return { ...state, saver };
}
