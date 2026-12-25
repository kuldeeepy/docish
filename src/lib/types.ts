// Types shared by the server and the browser. This file must stay free of
// server-only imports so client components can use it.

import type { JSONContent } from "@tiptap/react";

/** Roles that can be granted when sharing. */
export type ShareRole = "viewer" | "editor";

/** What the current user is to a document. The owner is never a share row. */
export type AccessRole = "owner" | ShareRole;

export type User = {
  id: string;
  name: string;
  email: string;
};

/** A user on the login page, with how many documents they can use, by role. */
export type DemoUser = User & {
  owned: number;
  canEdit: number; // shared with them as editor
  canView: number; // shared with them as viewer
};

/** A row on the dashboard. */
export type DocumentSummary = {
  id: string;
  title: string;
  role: AccessRole;
  ownerName: string;
  updatedAt: string; // ISO date
};

/** Everything the editor page needs. */
export type DocumentDetail = DocumentSummary & {
  content: JSONContent;
  /** Goes up on each content save; used to detect conflicting edits. */
  version: number;
};

export type Share = {
  user: User;
  role: ShareRole;
};

/** Every failed API call returns this body with a 4xx/5xx status. */
export type ApiErrorBody = {
  error: { code: ApiErrorCode; message: string };
};

export type ApiErrorCode =
  | "unauthenticated" // 401
  | "forbidden" // 403: you can see the document but not do this
  | "not_found" // 404: missing, or you have no access (we don't reveal which)
  | "invalid_input" // 400
  | "version_conflict" // 409
  | "too_large" // 413
  | "unsupported_file" // 415
  | "internal"; // 500

export const MAX_IMPORT_BYTES = 1024 * 1024;
export const IMPORT_EXTENSIONS = [".txt", ".md", ".docx"] as const;
export const MAX_TITLE_LENGTH = 200;

export function canEdit(role: AccessRole): boolean {
  return role === "owner" || role === "editor";
}
